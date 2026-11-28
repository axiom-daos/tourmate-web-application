import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthStorage } from '../../../../iam/infrastructure/auth-storage';
import { LiveUpdatesPort, PollingLiveUpdatesService } from '../../../application/live-updates.port';
import {
  ActiveTourExecutionItemView,
  resolveMonitoringErrorI18nKey,
  RiskLevel,
  TimelineItemView,
  TourExecutionLiveView,
  TourExecutionSummaryView,
  TourStatus,
} from '../../../domain/model/tour-execution.models';
import { TourMonitoringApi } from '../../../infrastructure/tour-monitoring-api';

/**
 * ADMIN desktop/tablet & mobile-responsive monitoring dashboard and execution detail view.
 *
 * <p>Provides a paginated table (and mobile cards) of active tour executions with filters
 * (status, riskLevel, guideId, date range), plus an interactive detail panel displaying
 * chronological timeline, incidents, active alerts, post-tour summary, and administrative
 * actions (resolve incident with notes, pause with reason, or abort with reason).</p>
 */
@Component({
  selector: 'app-admin-monitoring-dashboard',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  providers: [{ provide: LiveUpdatesPort, useExisting: PollingLiveUpdatesService }],
  templateUrl: './admin-monitoring-dashboard.html',
  styleUrl: './admin-monitoring-dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminMonitoringDashboard implements OnInit {
  private readonly api = inject(TourMonitoringApi);
  private readonly liveUpdates = inject(LiveUpdatesPort);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly detailLoading = signal(false);
  protected readonly actionBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);
  protected readonly feedbackKey = signal<string | null>(null);

  protected readonly filterStatus = signal<TourStatus | ''>('');
  protected readonly filterRisk = signal<RiskLevel | ''>('');
  protected readonly filterGuideId = signal<string>('');
  protected readonly page = signal(0);
  protected readonly size = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(0);

  protected readonly activeItems = signal<ActiveTourExecutionItemView[]>([]);
  protected readonly selectedExecution = signal<TourExecutionLiveView | null>(null);
  protected readonly selectedTimeline = signal<TimelineItemView[]>([]);
  protected readonly selectedSummary = signal<TourExecutionSummaryView | null>(null);

  protected readonly resolveIncidentId = signal<number | null>(null);
  protected readonly resolutionNotes = signal('');
  protected readonly adminActionReason = signal('');

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isFinite(idParam) && idParam > 0) {
      this.selectExecution(idParam);
    }

    this.liveUpdates
      .watch(() => this.fetchPageStream(), 10_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          if (res) {
            this.activeItems.set(res.content);
            this.totalElements.set(res.totalElements);
            this.totalPages.set(res.totalPages);
          }
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected applyFilters(): void {
    this.page.set(0);
    this.reloadPage();
  }

  protected changePage(delta: number): void {
    const next = this.page() + delta;
    if (next < 0 || (this.totalPages() > 0 && next >= this.totalPages())) return;
    this.page.set(next);
    this.reloadPage();
  }

  protected reloadPage(): void {
    this.loading.set(true);
    this.errorKey.set(null);
    this.fetchPageStream()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          if (res) {
            this.activeItems.set(res.content);
            this.totalElements.set(res.totalElements);
            this.totalPages.set(res.totalPages);
          }
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected selectExecution(executionId: number): void {
    this.detailLoading.set(true);
    this.errorKey.set(null);

    forkJoin({
      live: this.api.getTourExecutionLiveState(executionId, this.actorHeaders()),
      timeline: this.api
        .getTourExecutionTimeline(executionId, this.actorHeaders())
        .pipe(catchError(() => of([]))),
      summary: this.api
        .getTourExecutionSummary(executionId, this.actorHeaders())
        .pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ live, timeline, summary }) => {
          this.detailLoading.set(false);
          this.selectedExecution.set(live);
          this.selectedTimeline.set(timeline);
          this.selectedSummary.set(summary);
        },
        error: (err: unknown) => {
          this.detailLoading.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected submitResolveIncident(incidentId: number): void {
    const exec = this.selectedExecution();
    const notes = this.resolutionNotes().trim();
    if (!exec || !notes || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .resolveExecutionIncident(exec.id, incidentId, { resolutionNotes: notes }, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.resolveIncidentId.set(null);
          this.resolutionNotes.set('');
          this.feedbackKey.set('tourExecution.feedback.incident_resolved');
          this.selectExecution(exec.id);
          this.reloadPage();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected pauseSelected(): void {
    const exec = this.selectedExecution();
    const reason = this.adminActionReason().trim();
    if (!exec || !reason || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .pauseTourExecution(exec.id, { reason }, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.adminActionReason.set('');
          this.feedbackKey.set('tourExecution.feedback.paused');
          this.selectExecution(exec.id);
          this.reloadPage();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected resumeSelected(): void {
    const exec = this.selectedExecution();
    if (!exec || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .resumeTourExecution(exec.id, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.feedbackKey.set('tourExecution.feedback.resumed');
          this.selectExecution(exec.id);
          this.reloadPage();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  protected abortSelected(): void {
    const exec = this.selectedExecution();
    const reason = this.adminActionReason().trim();
    if (!exec || !reason || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.errorKey.set(null);

    this.api
      .abortTourExecution(exec.id, { reason }, this.actorHeaders())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.actionBusy.set(false);
          this.adminActionReason.set('');
          this.feedbackKey.set('tourExecution.feedback.aborted');
          this.selectExecution(exec.id);
          this.reloadPage();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.errorKey.set(resolveMonitoringErrorI18nKey(err));
        },
      });
  }

  private fetchPageStream() {
    const parsedGuide = Number(this.filterGuideId());
    return this.api.getActiveTourExecutions(
      {
        status: this.filterStatus(),
        riskLevel: this.filterRisk(),
        guideId: Number.isFinite(parsedGuide) && parsedGuide > 0 ? parsedGuide : null,
        page: this.page(),
        size: this.size(),
      },
      this.actorHeaders(),
    );
  }

  private actorHeaders(): { userId: number; roles: string[] } {
    const session = AuthStorage.load();
    return {
      userId: session?.id ?? 1,
      roles: session?.roles?.length ? session.roles : ['ROLE_ADMIN'],
    };
  }
}
