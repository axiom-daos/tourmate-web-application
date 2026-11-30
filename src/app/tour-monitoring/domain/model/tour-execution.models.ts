/**
 * Strict domain models and API DTO contracts for the TourMonitoring (`TourExecution`) bounded context.
 */

export type TourStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'ABORTED';

export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export type ExecutionIncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ExecutionIncidentStatus = 'OPEN' | 'RESOLVED';

export type ParticipantAttendanceStatus = 'PENDING' | 'PRESENT' | 'ABSENT';

export type ExecutionAlertType = 'SOS' | 'RISK_ESCALATION' | 'CHECKPOINT_DELAY';

export type MonitoringRole = 'GUIDE' | 'TOURIST' | 'ADMIN';

export interface CheckpointView {
  id: number;
  name: string;
  sequenceOrder: number;
  latitude: number;
  longitude: number;
  expectedArrival: string;
  latestAllowedArrival: string;
  reached: boolean;
  reachedAt: string | null;
  delayMinutes: number;
  delayedBeyondTolerance: boolean;
}

export interface ExecutionIncidentView {
  id: number;
  type: string;
  severity: ExecutionIncidentSeverity;
  status: ExecutionIncidentStatus;
  description: string;
  latitude: number | null;
  longitude: number | null;
  reportedById: number;
  reportedByRole: string;
  resolutionNotes: string | null;
  reportedAt: string;
  resolvedAt: string | null;
}

export interface ExecutionAlertView {
  id: number;
  type: ExecutionAlertType;
  riskLevel: RiskLevel;
  message: string;
  sourceUserId: number;
  sourceRole: string;
  latitude: number | null;
  longitude: number | null;
  active: boolean;
  createdAt: string;
}

export interface TourExecutionLiveView {
  id: number;
  tourId: number;
  guideId: number;
  bookingId: number | null;
  status: TourStatus;
  riskLevel: RiskLevel;
  currentLatitude: number | null;
  currentLongitude: number | null;
  scheduledStartAt: string;
  startedAt: string | null;
  pausedAt: string | null;
  pauseReason: string | null;
  currentDelayMinutes: number;
  checkedInCount: number;
  totalParticipants: number;
  nextCheckpoint: CheckpointView | null;
  checkpoints: CheckpointView[];
  participants?: ParticipantStatusItemView[];
  incidents: ExecutionIncidentView[];
  activeAlerts: ExecutionAlertView[];
}

export interface ActiveTourExecutionItemView {
  id: number;
  tourId: number;
  guideId: number;
  bookingId: number | null;
  status: TourStatus;
  riskLevel: RiskLevel;
  scheduledStartAt: string;
  startedAt: string | null;
  checkedInCount: number;
  totalParticipants: number;
  reachedCheckpoints: number;
  totalCheckpoints: number;
  openIncidentsCount: number;
  activeAlertsCount: number;
  currentDelayMinutes: number;
}

export interface PagedActiveExecutionsResponse {
  content: ActiveTourExecutionItemView[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TimelineItemView {
  id: number;
  eventType: string;
  description: string;
  occurredAt: string;
}

export interface ParticipantStatusItemView {
  participantId: number;
  touristId: number;
  bookingId: number | null;
  status: ParticipantAttendanceStatus;
  checkedInAt: string | null;
  touristName?: string | null;
}

export interface ParticipantsStatusView {
  tourExecutionId: number;
  presentCount: number;
  absentCount: number;
  pendingCount: number;
  participants: ParticipantStatusItemView[];
}

export interface TourExecutionSummaryView {
  tourExecutionId: number;
  tourId: number;
  guideId: number;
  status: TourStatus;
  finalRiskLevel: RiskLevel;
  scheduledStartAt: string;
  startedAt: string | null;
  completedAt: string | null;
  abortedAt: string | null;
  abortReason: string | null;
  durationMinutes: number;
  reachedCheckpointsCount: number;
  totalCheckpointsCount: number;
  delayedCheckpointsCount: number;
  totalDelayMinutes: number;
  totalIncidentsCount: number;
  resolvedIncidentsCount: number;
  criticalIncidentsCount: number;
  presentParticipantsCount: number;
  absentParticipantsCount: number;
}

export interface TourExecutionStateResponse {
  id: number;
  tourId: number;
  guideId: number;
  bookingId: number | null;
  status: TourStatus;
  riskLevel: RiskLevel;
  scheduledStartAt: string;
  startedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  abortedAt: string | null;
  pauseReason: string | null;
  abortReason: string | null;
  checkedInCount: number;
  totalParticipants: number;
  reachedCheckpoints: number;
  totalCheckpoints: number;
}

export interface CreateTourExecutionRequest {
  tourId: number;
  guideId: number;
  bookingId?: number | null;
  scheduledStartAt: string;
  initialLatitude?: number | null;
  initialLongitude?: number | null;
  checkpoints: {
    id: number;
    name: string;
    sequenceOrder: number;
    latitude: number;
    longitude: number;
    expectedArrival: string;
    latestAllowedArrival: string;
  }[];
  participants: {
    participantId: number;
    touristId: number;
    bookingId?: number | null;
  }[];
}

export interface ReportExecutionIncidentRequest {
  type: string;
  severity: ExecutionIncidentSeverity;
  description: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ResolveExecutionIncidentRequest {
  resolutionNotes: string;
}

export interface TriggerSosRequest {
  reason?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ReasonRequest {
  reason: string;
}

export interface ActiveExecutionsFilter {
  status?: TourStatus | '';
  riskLevel?: RiskLevel | '';
  guideId?: number | null;
  fromDate?: string | null;
  toDate?: string | null;
  page?: number;
  size?: number;
}

const DOMAIN_ERROR_I18N_MAP: Readonly<Record<string, string>> = {
  INVALID_STATE_TRANSITION: 'tourExecution.errors.INVALID_STATE_TRANSITION',
  CHECKPOINT_ALREADY_REACHED: 'tourExecution.errors.CHECKPOINT_ALREADY_REACHED',
  INCIDENT_ALREADY_RESOLVED: 'tourExecution.errors.INCIDENT_ALREADY_RESOLVED',
  INSUFFICIENT_CHECK_INS: 'tourExecution.errors.INSUFFICIENT_CHECK_INS',
  UNRESOLVED_CRITICAL_INCIDENTS: 'tourExecution.errors.UNRESOLVED_CRITICAL_INCIDENTS',
  GUIDE_NOT_ENABLED: 'tourExecution.errors.GUIDE_NOT_ENABLED',
  FORBIDDEN_ROLE: 'tourExecution.errors.FORBIDDEN_ROLE',
  FORBIDDEN_NOT_TOUR_OWNER: 'tourExecution.errors.FORBIDDEN_NOT_TOUR_OWNER',
  FORBIDDEN_NOT_TOUR_PARTICIPANT: 'tourExecution.errors.FORBIDDEN_NOT_TOUR_PARTICIPANT',
  CONCURRENT_MODIFICATION_CONFLICT: 'tourExecution.errors.CONCURRENT_MODIFICATION_CONFLICT',
  RESOURCE_NOT_FOUND: 'tourExecution.errors.RESOURCE_NOT_FOUND',
  VALIDATION_ERROR: 'tourExecution.errors.VALIDATION_ERROR',
};

/**
 * Extracts a stable i18n translation key or readable message from an HTTP ProblemDetail error.
 */
export function resolveMonitoringErrorI18nKey(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = error as {
      error?: { errorCode?: string; code?: string; detail?: string };
      errorCode?: string;
      status?: number;
    };
    const domainCode =
      candidate.error?.errorCode ?? candidate.error?.code ?? candidate.errorCode ?? '';
    if (domainCode && DOMAIN_ERROR_I18N_MAP[domainCode]) {
      return DOMAIN_ERROR_I18N_MAP[domainCode];
    }
    if (candidate.status === 403) {
      return 'tourExecution.errors.FORBIDDEN_ROLE';
    }
    if (candidate.status === 404) {
      return 'tourExecution.errors.RESOURCE_NOT_FOUND';
    }
    if (candidate.status === 409) {
      return 'tourExecution.errors.INVALID_STATE_TRANSITION';
    }
    if (candidate.status === 422) {
      return 'tourExecution.errors.BUSINESS_RULE_VIOLATION';
    }
  }
  return 'tourExecution.errors.GENERIC';
}
