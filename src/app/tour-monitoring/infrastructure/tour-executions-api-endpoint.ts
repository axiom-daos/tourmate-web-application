import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActiveExecutionsFilter,
  CheckpointView,
  CreateTourExecutionRequest,
  ExecutionAlertView,
  ExecutionIncidentView,
  PagedActiveExecutionsResponse,
  ParticipantStatusItemView,
  ParticipantsStatusView,
  ReasonRequest,
  ReportExecutionIncidentRequest,
  ResolveExecutionIncidentRequest,
  TimelineItemView,
  TourExecutionLiveView,
  TourExecutionStateResponse,
  TourExecutionSummaryView,
  TriggerSosRequest,
} from '../domain/model/tour-execution.models';

export interface ActorOverrideHeaders {
  userId?: number;
  roles?: string[];
}

/**
 * Isolated HTTP client adapter for `/api/v1/tour-executions`, `/api/v1/guides/me/current-tour`,
 * and `/api/v1/tourists/me/tour-progress`.
 */
export class TourExecutionsApiEndpoint {
  private readonly baseUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderTourExecutionsEndpointPath}`;
  private readonly guideCurrentTourUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderGuidesMeCurrentTourEndpointPath}`;
  private readonly touristProgressUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderTouristsMeTourProgressEndpointPath}`;

  constructor(private readonly http: HttpClient) {}

  createExecution(
    payload: CreateTourExecutionRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(this.baseUrl, payload, {
      headers: this.buildHeaders(actor),
    });
  }

  checkInParticipant(
    executionId: number,
    participantId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<ParticipantStatusItemView> {
    return this.http.post<ParticipantStatusItemView>(
      `${this.baseUrl}/${executionId}/participants/${participantId}/check-in`,
      {},
      { headers: this.buildHeaders(actor) },
    );
  }

  startExecution(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(
      `${this.baseUrl}/${executionId}/start`,
      {},
      { headers: this.buildHeaders(actor) },
    );
  }

  reachCheckpoint(
    executionId: number,
    checkpointId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<CheckpointView> {
    return this.http.post<CheckpointView>(
      `${this.baseUrl}/${executionId}/checkpoints/${checkpointId}/reach`,
      {},
      { headers: this.buildHeaders(actor) },
    );
  }

  reportIncident(
    executionId: number,
    payload: ReportExecutionIncidentRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionIncidentView> {
    return this.http.post<ExecutionIncidentView>(
      `${this.baseUrl}/${executionId}/incidents`,
      payload,
      { headers: this.buildHeaders(actor) },
    );
  }

  resolveIncident(
    executionId: number,
    incidentId: number,
    payload: ResolveExecutionIncidentRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionIncidentView> {
    return this.http.post<ExecutionIncidentView>(
      `${this.baseUrl}/${executionId}/incidents/${incidentId}/resolve`,
      payload,
      { headers: this.buildHeaders(actor) },
    );
  }

  triggerSos(
    executionId: number,
    payload: TriggerSosRequest = {},
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionAlertView> {
    return this.http.post<ExecutionAlertView>(
      `${this.baseUrl}/${executionId}/sos`,
      payload,
      { headers: this.buildHeaders(actor) },
    );
  }

  pauseExecution(
    executionId: number,
    payload: ReasonRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(
      `${this.baseUrl}/${executionId}/pause`,
      payload,
      { headers: this.buildHeaders(actor) },
    );
  }

  resumeExecution(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(
      `${this.baseUrl}/${executionId}/resume`,
      {},
      { headers: this.buildHeaders(actor) },
    );
  }

  completeExecution(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(
      `${this.baseUrl}/${executionId}/complete`,
      {},
      { headers: this.buildHeaders(actor) },
    );
  }

  abortExecution(
    executionId: number,
    payload: ReasonRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> {
    return this.http.post<TourExecutionStateResponse>(
      `${this.baseUrl}/${executionId}/abort`,
      payload,
      { headers: this.buildHeaders(actor) },
    );
  }

  getActiveExecutions(
    filter: ActiveExecutionsFilter = {},
    actor?: ActorOverrideHeaders,
  ): Observable<PagedActiveExecutionsResponse> {
    let params = new HttpParams()
      .set('page', String(filter.page ?? 0))
      .set('size', String(filter.size ?? 10));

    if (filter.status) {
      params = params.set('status', filter.status);
    }
    if (filter.riskLevel) {
      params = params.set('riskLevel', filter.riskLevel);
    }
    if (filter.guideId != null && filter.guideId > 0) {
      params = params.set('guideId', String(filter.guideId));
    }
    if (filter.fromDate) {
      params = params.set('fromDate', filter.fromDate);
    }
    if (filter.toDate) {
      params = params.set('toDate', filter.toDate);
    }

    return this.http.get<PagedActiveExecutionsResponse>(`${this.baseUrl}/active`, {
      params,
      headers: this.buildHeaders(actor),
    });
  }

  getLiveState(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionLiveView> {
    return this.http.get<TourExecutionLiveView>(`${this.baseUrl}/${executionId}/live`, {
      headers: this.buildHeaders(actor),
    });
  }

  getTimeline(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TimelineItemView[]> {
    return this.http.get<TimelineItemView[]>(`${this.baseUrl}/${executionId}/timeline`, {
      headers: this.buildHeaders(actor),
    });
  }

  getParticipantsStatus(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<ParticipantsStatusView> {
    return this.http.get<ParticipantsStatusView>(
      `${this.baseUrl}/${executionId}/participants/status`,
      { headers: this.buildHeaders(actor) },
    );
  }

  getSummary(
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionSummaryView> {
    return this.http.get<TourExecutionSummaryView>(`${this.baseUrl}/${executionId}/summary`, {
      headers: this.buildHeaders(actor),
    });
  }

  getGuideCurrentTour(actor?: ActorOverrideHeaders): Observable<TourExecutionLiveView> {
    return this.http.get<TourExecutionLiveView>(this.guideCurrentTourUrl, {
      headers: this.buildHeaders(actor),
    });
  }

  getTouristTourProgress(actor?: ActorOverrideHeaders): Observable<TourExecutionLiveView> {
    return this.http.get<TourExecutionLiveView>(this.touristProgressUrl, {
      headers: this.buildHeaders(actor),
    });
  }

  private buildHeaders(actor?: ActorOverrideHeaders): HttpHeaders {
    let headers = new HttpHeaders();
    if (actor?.userId != null && actor.userId > 0) {
      headers = headers.set('X-Actor-Id', String(actor.userId));
    }
    if (actor?.roles?.length) {
      headers = headers.set('X-Actor-Roles', actor.roles.join(','));
    }
    return headers;
  }
}
