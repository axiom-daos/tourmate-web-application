import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthStorage } from '../../../../iam/infrastructure/auth-storage';
import { ProfilesStore } from '../../../../profiles/application/profiles.store';
import { LiveUpdatesPort, PollingLiveUpdatesService } from '../../../application/live-updates.port';
import { TourMonitoringStore } from '../../../application/tour-monitoring.store';
import {
  CheckpointView,
  ExecutionIncidentSeverity,
  ParticipantStatusItemView,
  ParticipantsStatusView,
  resolveMonitoringErrorI18nKey,
  TourExecutionLiveView,
} from '../../../domain/model/tour-execution.models';
import { TourMonitoringApi } from '../../../infrastructure/tour-monitoring-api';
import {
  SosConfirmDialog,
  SosConfirmDialogResult,
} from '../../components/sos-confirm-dialog/sos-confirm-dialog';

/**
 * GUIDE mobile-first outdoor view ("Mi tour actual").
 *
 * <p>Provides real-time execution status, assigned tours selector, next checkpoint, participant
 * check-in controls, state-driven action buttons (start, reach checkpoint, pause/resume, complete),
 * incident reporting, and a large always-accessible SOS button with confirmation dialog.</p>
 */
@Component({
  selector: 'app-guide-current-tour',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  providers: [{ provide: LiveUpdatesPort, useExisting: PollingLiveUpdatesService }],
  templateUrl: './guide-current-tour.html',
  styleUrl: './guide-current-tour.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideCurrentTour implements OnInit {
  private readonly api = inject(TourMonitoringApi);
  protected readonly monitoringStore = inject(TourMonitoringStore, { optional: true });
  protected readonly profilesStore = inject(ProfilesStore, { optional: true });
  private readonly translate = inject(TranslateService);
  private readonly liveUpdates = inject(LiveUpdatesPort);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly actionBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);
  protected readonly feedbackKey = signal<string | null>(null);

  protected readonly liveExecution = signal<TourExecutionLiveView | null>(null);
  protected readonly participantsStatus = signal<ParticipantsStatusView | null>(null);
  protected readonly manualTourSelection = signal(false);

  protected readonly assignedExpeditions = computed(
    () => this.monitoringStore?.activeExpeditionOptions?.() ?? [],
  );

  protected readonly currentTourTitle = computed(() => {
    const store = this.monitoringStore;
    const activeTour = store?.selectedActiveTour?.();
    if (store && activeTour && store.tourTitleForActiveTour) {
      return store.tourTitleForActiveTour(activeTour);
    }
    const exec = this.effectiveExecution();
    if (exec && store?.tours) {
      const tour = store.tours().find((t) => Number(t.id) === Number(exec.tourId));
      if (tour) return tour.details.title;
    }
    return null;
  });

  protected readonly effectiveExecution = computed<TourExecutionLiveView | null>(() => {
    const store = this.monitoringStore;
    const activeTour = store?.selectedActiveTour?.();
    const backendLive = this.liveExecution();

    const schedule = store?.selectedSchedule?.();
    const storeCheckpoints: CheckpointView[] = (store?.routeCheckpoints?.() ?? []).map((cp, index) => ({
      id: cp.id,
      name: cp.name,
      sequenceOrder: cp.orderIndex || index + 1,
      latitude: cp.latitude,
      longitude: cp.longitude,
      expectedArrival: schedule?.departureDateTime || activeTour?.startedAt || new Date().toISOString(),
      latestAllowedArrival: schedule?.departureDateTime || activeTour?.startedAt || new Date().toISOString(),
      reached: false,
      reachedAt: null,
      delayMinutes: 0,
      delayedBeyondTolerance: false,
    }));

    const storeParticipants = store?.participantsForTour?.() ?? [];

    if (backendLive && (!this.manualTourSelection() || !activeTour || Number(backendLive.id) === Number(activeTour.id))) {
      const mergedCheckpoints =
        backendLive.checkpoints.length > 0 ? backendLive.checkpoints : storeCheckpoints;
      const mergedNextCheckpoint =
        backendLive.nextCheckpoint ?? mergedCheckpoints.find((cp) => !cp.reached) ?? null;
      const mergedTotalParticipants =
        backendLive.totalParticipants > 0 ? backendLive.totalParticipants : storeParticipants.length;
      const mergedCheckedIn =
        backendLive.totalParticipants > 0 ? backendLive.checkedInCount : storeParticipants.length;

      return {
        ...backendLive,
        checkpoints: mergedCheckpoints,
        nextCheckpoint: mergedNextCheckpoint,
        totalParticipants: mergedTotalParticipants,
        checkedInCount: mergedCheckedIn,
      };
    }

    if (!store || !activeTour) return backendLive;

    const status = activeTour.status === 'FINISHED' ? 'COMPLETED' : 'IN_PROGRESS';

    return {
      id: activeTour.id,
      tourId: schedule?.tourId ?? activeTour.tourScheduleId,
      guideId: activeTour.guideId,
      bookingId: activeTour.tourScheduleId,
      status,
      riskLevel: 'LOW',
      currentLatitude: activeTour.currentLatitude,
      currentLongitude: activeTour.currentLongitude,
      scheduledStartAt: schedule?.departureDateTime || activeTour.startedAt || new Date().toISOString(),
      startedAt: activeTour.startedAt || new Date().toISOString(),
      pausedAt: null,
      pauseReason: null,
      currentDelayMinutes: 0,
      checkedInCount: storeParticipants.length,
      totalParticipants: storeParticipants.length,
      nextCheckpoint: storeCheckpoints[0] ?? null,
      checkpoints: storeCheckpoints,
      incidents: [],
      activeAlerts: [],
    };
  });

  protected readonly effectiveParticipants = computed<ParticipantsStatusView | null>(() => {
    const store = this.monitoringStore;
    const activeTour = store?.selectedActiveTour?.();
    const backendPs = this.participantsStatus();
    if (backendPs && backendPs.participants.length > 0 && !this.manualTourSelection()) {
      return backendPs;
    }

    const liveParticipants = this.liveExecution()?.participants ?? [];
    if (liveParticipants.length > 0 && !this.manualTourSelection()) {
      return {
        tourExecutionId: this.liveExecution()!.id,
        presentCount: liveParticipants.filter((p) => p.status === 'PRESENT').length,
        absentCount: liveParticipants.filter((p) => p.status === 'ABSENT').length,
        pendingCount: liveParticipants.filter((p) => p.status === 'PENDING').length,
        participants: liveParticipants,
      };
    }

    if (!store || !activeTour) return backendPs;

    const items = (store.participantsForTour?.() ?? []).map((p) => ({
      participantId: p.id,
      touristId: p.userId,
      bookingId: p.tourScheduleId,
      status: 'PRESENT' as const,
      checkedInAt: p.joinedAt,
      touristName: this.resolveTouristName(p.userId),
    }));

    return {
      tourExecutionId: activeTour.id,
      presentCount: items.length,
      absentCount: 0,
      pendingCount: 0,
      participants: items,
    };
  });

  protected participantDisplayName(participant: ParticipantStatusItemView): string {
    const directName = participant.touristName?.trim();
    if (directName) {
      return directName;
    }
    const resolved = this.resolveTouristName(participant.touristId);
    if (resolved) {
      return resolved;
    }
    return `${this.translate.instant('tourExecution.common.tourist')} #${participant.touristId}`;
  }

  private resolveTouristName(touristId: number): string | null {
    const profiles = this.profilesStore?.profiles?.() ?? [];
    const matchedProfile =
      profiles.find((candidate) => Number(candidate.userId) === Number(touristId)) ??
      profiles.find((candidate) => Number(candidate.id) === Number(touristId));
    if (matchedProfile?.fullName?.trim()) {
      return matchedProfile.fullName.trim();
    }

    const storeName = this.monitoringStore?.userDisplayName?.(touristId);
    if (storeName && !storeName.startsWith('#')) {
      return storeName;
    }
    return null;
  }

  protected readonly pauseReason = signal('');
  protected readonly showPauseForm = signal(false);

  protected readonly showIncidentForm = signal(false);
  protected readonly incidentType = signal('MEDICAL');
  protected readonly incidentSeverity = signal<ExecutionIncidentSeverity>('MEDIUM');
  protected readonly incidentDescription = signal('');

  protected readonly canCheckIn = computed(() => {
    const status = this.effectiveExecution()?.status;
    return status === 'SCHEDULED' || status === 'IN_PROGRESS' || status === 'PAUSED';
  });

  protected readonly canStart = computed(() => this.effectiveExecution()?.status === 'SCHEDULED');

  protected readonly canReachCheckpoint = computed(
    () =>
      this.effectiveExecution()?.status === 'IN_PROGRESS' &&
      this.effectiveExecution()?.nextCheckpoint != null,
  );

  protected readonly canPause = computed(() => this.effectiveExecution()?.status === 'IN_PROGRESS');

  protected readonly canResume = computed(() => this.effectiveExecution()?.status === 'PAUSED');

  protected readonly hasUnresolvedCriticalIncidents = computed(() =>
    (this.effectiveExecution()?.incidents ?? []).some(
      (i) => i.status === 'OPEN' && i.severity === 'CRITICAL',
    ),
  );

  protected readonly canComplete = computed(
    () =>
      this.effectiveExecution()?.status === 'IN_PROGRESS' && !this.hasUnresolvedCriticalIncidents(),
  );

  protected readonly canTriggerSos = computed(() => {
    const status = this.effectiveExecution()?.status;
    return status === 'IN_PROGRESS' || status === 'PAUSED';
  });

  ngOnInit(): void {
    this.profilesStore?.ensureLoaded?.();
    this.monitoringStore?.ensureLoaded?.();
    this.startPolling();
  }

  protected selectAssignedTour(activeTourId: number): void {
    this.manualTourSelection.set(true);
    this.monitoringStore?.selectActiveTour?.(Number(activeTourId));
  }

  protected retryLoad(): void {
    this.errorKey.set(null);
    this.loading.set(true);
    this.loadSnapshot();
  }

  protected checkIn(participantId: number): void {
    const exec = this.effectiveExecution();
    if (!exec || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .checkInParticipant(exec.id, participantId, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.checked_in');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected startTour(): void {
    const exec = this.effectiveExecution();
    if (!exec || !this.canStart() || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .startTourExecution(exec.id, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.started');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected markNextCheckpointReached(): void {
    const exec = this.effectiveExecution();
    const nextCp = exec?.nextCheckpoint;
    if (!exec || !nextCp || !this.canReachCheckpoint() || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .reachCheckpoint(exec.id, nextCp.id, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.checkpoint_reached');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected submitPause(): void {
    const exec = this.effectiveExecution();
    const reason = this.pauseReason().trim();
    if (!exec || !reason || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .pauseTourExecution(exec.id, { reason }, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.pauseReason.set('');
          this.showPauseForm.set(false);
          this.feedbackKey.set('tourExecution.feedback.paused');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected resumeTour(): void {
    const exec = this.effectiveExecution();
    if (!exec || !this.canResume() || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .resumeTourExecution(exec.id, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.resumed');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected completeTour(): void {
    const exec = this.effectiveExecution();
    if (!exec || !this.canComplete() || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .completeTourExecution(exec.id, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.completed');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected submitIncident(): void {
    const exec = this.effectiveExecution();
    const description = this.incidentDescription().trim();
    if (!exec || !description || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .reportExecutionIncident(
        exec.id,
        {
          type: this.incidentType(),
          severity: this.incidentSeverity(),
          description,
          latitude: exec.currentLatitude,
          longitude: exec.currentLongitude,
        },
        this.actorHeaders(),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.incidentDescription.set('');
          this.showIncidentForm.set(false);
          this.feedbackKey.set('tourExecution.feedback.incident_reported');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected openSosConfirmation(): void {
    const exec = this.effectiveExecution();
    if (!exec || !this.canTriggerSos() || this.actionBusy()) return;

    const dialogRef = this.dialog.open<SosConfirmDialog, unknown, SosConfirmDialogResult>(
      SosConfirmDialog,
      {
        width: '420px',
        maxWidth: '94vw',
        data: { tourId: exec.tourId, role: 'GUIDE' },
        autoFocus: 'first-tabbable',
        restoreFocus: true,
      },
    );

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result?.confirmed) {
          this.executeSos(exec.id, result.reason);
        }
      });
  }

  private executeSos(executionId: number, reason: string): void {
    const exec = this.effectiveExecution();
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .triggerExecutionSos(
        executionId,
        {
          reason: reason || 'Emergency SOS triggered by guide',
          latitude: exec?.currentLatitude ?? null,
          longitude: exec?.currentLongitude ?? null,
        },
        this.actorHeaders(),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.sos_triggered');
          this.loadSnapshot();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  private startPolling(): void {
    this.liveUpdates
      .watch(() => this.api.getGuideCurrentTour(this.actorHeaders()), 10_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (live) => {
          this.liveExecution.set(live);
          this.loading.set(false);
          this.loadParticipants(live.id);
        },
        error: (err: { status?: number }) => {
          this.loading.set(false);
          if (err?.status === 404) {
            this.liveExecution.set(null);
            this.errorKey.set(null);
          } else {
            this.errorKey.set(resolveMonitoringErrorI18nKey(err));
          }
        },
      });
  }

  private loadSnapshot(): void {
    this.api
      .getGuideCurrentTour(this.actorHeaders())
      .pipe(
        catchError((err: { status?: number }) => {
          if (err?.status === 404) {
            this.liveExecution.set(null);
            return of(null);
          }
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((live) => {
        this.loading.set(false);
        if (live) {
          this.liveExecution.set(live);
          this.loadParticipants(live.id);
        }
      });
  }

  private loadParticipants(executionId: number): void {
    forkJoin({
      participants: this.api
        .getTourExecutionParticipantsStatus(executionId, this.actorHeaders())
        .pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ participants }) => {
        if (participants) {
          this.participantsStatus.set(participants);
        }
      });
  }

  private actorHeaders(): { userId: number; roles: string[] } {
    const session = AuthStorage.load();
    return {
      userId: session?.id ?? 5,
      roles: session?.roles?.length ? session.roles : ['ROLE_TOUR_GUIDE'],
    };
  }
}
