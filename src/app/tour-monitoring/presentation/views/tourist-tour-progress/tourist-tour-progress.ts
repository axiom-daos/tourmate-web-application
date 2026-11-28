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
import { TranslatePipe } from '@ngx-translate/core';
import { AuthStorage } from '../../../../iam/infrastructure/auth-storage';
import { LiveUpdatesPort, PollingLiveUpdatesService } from '../../../application/live-updates.port';
import {
  ExecutionIncidentSeverity,
  resolveMonitoringErrorI18nKey,
  TourExecutionLiveView,
} from '../../../domain/model/tour-execution.models';
import { TourMonitoringApi } from '../../../infrastructure/tour-monitoring-api';
import {
  SosConfirmDialog,
  SosConfirmDialogResult,
} from '../../components/sos-confirm-dialog/sos-confirm-dialog';

/**
 * TOURIST mobile-first view displaying real-time progress of the tourist's own tour,
 * checkpoint timeline, incident reporting form, and emergency SOS button with confirmation.
 */
@Component({
  selector: 'app-tourist-tour-progress',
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
  templateUrl: './tourist-tour-progress.html',
  styleUrl: './tourist-tour-progress.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TouristTourProgress implements OnInit {
  private readonly api = inject(TourMonitoringApi);
  private readonly liveUpdates = inject(LiveUpdatesPort);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly actionBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);
  protected readonly feedbackKey = signal<string | null>(null);
  protected readonly tourProgress = signal<TourExecutionLiveView | null>(null);

  protected readonly showIncidentForm = signal(false);
  protected readonly incidentType = signal('SAFETY');
  protected readonly incidentSeverity = signal<ExecutionIncidentSeverity>('MEDIUM');
  protected readonly incidentDescription = signal('');

  protected readonly canReportOrSos = computed(() => {
    const status = this.tourProgress()?.status;
    return status === 'IN_PROGRESS' || status === 'PAUSED';
  });

  ngOnInit(): void {
    this.startPolling();
  }

  protected retryLoad(): void {
    this.errorKey.set(null);
    this.loading.set(true);
    this.api
      .getTouristTourProgress(this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.tourProgress.set(view);
          this.loading.set(false);
        },
        error: (err: { status?: number }) => {
          this.loading.set(false);
          if (err?.status === 404) {
            this.tourProgress.set(null);
          } else {
            this.errorKey.set(resolveMonitoringErrorI18nKey(err));
          }
        },
      });
  }

  protected submitIncident(): void {
    const exec = this.tourProgress();
    const description = this.incidentDescription().trim();
    if (!exec || !description || !this.canReportOrSos() || this.actionBusy()) return;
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
          this.retryLoad();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected openSosConfirmation(): void {
    const exec = this.tourProgress();
    if (!exec || !this.canReportOrSos() || this.actionBusy()) return;

    const ref = this.dialog.open<SosConfirmDialog, unknown, SosConfirmDialogResult>(
      SosConfirmDialog,
      {
        width: '420px',
        maxWidth: '94vw',
        data: { tourId: exec.tourId, role: 'TOURIST' },
        autoFocus: 'first-tabbable',
        restoreFocus: true,
      },
    );

    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result?.confirmed) {
          this.actionBusy.set(true);
          this.api
            .triggerExecutionSos(
              exec.id,
              {
                reason: result.reason || 'Emergency SOS triggered by tourist',
                latitude: exec.currentLatitude,
                longitude: exec.currentLongitude,
              },
              this.actorHeaders(),
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => {
                this.actionBusy.set(false);
                this.feedbackKey.set('tourExecution.feedback.sos_triggered');
                this.retryLoad();
              },
              error: (err: unknown) => {
                this.actionBusy.set(false);
                this.errorKey.set(resolveMonitoringErrorI18nKey(err));
              },
            });
        }
      });
  }

  private startPolling(): void {
    this.liveUpdates
      .watch(() => this.api.getTouristTourProgress(this.actorHeaders()), 10_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.tourProgress.set(view);
          this.loading.set(false);
        },
        error: (err: { status?: number }) => {
          this.loading.set(false);
          if (err?.status === 404) {
            this.tourProgress.set(null);
            this.errorKey.set(null);
          } else {
            this.errorKey.set(resolveMonitoringErrorI18nKey(err));
          }
        },
      });
  }

  private actorHeaders(): { userId: number; roles: string[] } {
    const session = AuthStorage.load();
    return {
      userId: session?.id ?? 3,
      roles: session?.roles?.length ? session.roles : ['ROLE_USER'],
    };
  }
}
