import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { IncidentStore } from './incident.store';
import { SafetyRoleContext } from './safety-role.context';
import { Incident } from '../domain/model/aggregates/incident.entity';
import { IncidentStatus } from '../domain/model/value-object/incident-status';
import {
  LocationReport,
  NewSafetyAlert,
  NewTelemetryRecord,
  NewWearableRecord,
  SafetyAlert,
  TelemetryRecord,
  WearableRecord,
} from '../domain/model/safety-records';
import { SafetyMonitoringApi, SafetyMonitoringData } from '../infrastructure/safety-monitoring-api';

@Injectable({ providedIn: 'root' })
export class SafetyMonitoringStore {
  private readonly api = inject(SafetyMonitoringApi);
  private readonly incidentStore = inject(IncidentStore);
  private readonly roleContext = inject(SafetyRoleContext);

  private readonly locationsSignal = signal<LocationReport[]>([]);
  private readonly alertsSignal = signal<SafetyAlert[]>([]);
  private readonly telemetrySignal = signal<TelemetryRecord[]>([]);
  private readonly wearablesSignal = signal<WearableRecord[]>([]);
  private readonly summarySignal = signal<SafetyMonitoringData | null>(null);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly locations = this.locationsSignal.asReadonly();
  readonly alerts = this.alertsSignal.asReadonly();
  readonly telemetry = this.telemetrySignal.asReadonly();
  readonly wearables = this.wearablesSignal.asReadonly();
  readonly summary = this.summarySignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  readonly allAlerts = computed<SafetyAlert[]>(() => [
    ...this.alertsSignal(),
    ...this.incidentStore.visibleIncidents().map((incident) => this.toIncidentAlert(incident)),
  ]);

  readonly visibleLocations = computed(() => this.scopeToActor(this.locationsSignal()));
  readonly visibleAlerts = computed(() => this.scopeToActor(this.allAlerts()));
  readonly visibleTelemetry = computed(() => this.scopeToActor(this.telemetrySignal()));
  readonly visibleWearables = computed(() => this.scopeToActor(this.wearablesSignal()));

  readonly activeAlerts = computed(() =>
    this.visibleAlerts().filter((alert) => alert.status === 'ACTIVE'),
  );

  readonly latestTelemetry = computed(() => {
    const latestByParticipant = new Map<string, TelemetryRecord>();
    for (const record of [...this.visibleTelemetry()].sort(
      (left, right) => Date.parse(right.recordedAt) - Date.parse(left.recordedAt),
    )) {
      const key = `${record.expeditionId}:${record.touristId}`;
      if (!latestByParticipant.has(key)) latestByParticipant.set(key, record);
    }
    return [...latestByParticipant.values()];
  });

  readonly latestLocations = computed(() => {
    const latestByParticipant = new Map<string, LocationReport>();
    for (const location of [...this.visibleLocations()].sort(
      (left, right) => Date.parse(right.recordedAt) - Date.parse(left.recordedAt),
    )) {
      const key = `${location.expeditionId}:${location.touristId}`;
      if (!latestByParticipant.has(key)) latestByParticipant.set(key, location);
    }
    return [...latestByParticipant.values()];
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.api.getSafetyData().subscribe({
      next: (data) => {
        this.setData(data);
        this.loadingSignal.set(false);
      },
      error: (error) => {
        this.loadingSignal.set(false);
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.data_load_error',
        );
        console.error('Error loading safety monitoring data', error);
      },
    });
  }

  loadMonitoringSummary(expeditionId: number): void {
    if (!this.roleContext.canViewMonitoringSummary()) {
      this.summarySignal.set(null);
      return;
    }
    this.api.getMonitoringSummary(expeditionId).subscribe({
      next: (summary) => {
        this.summarySignal.set(summary);
        this.errorSignal.set(null);
      },
      error: (error) => {
        this.summarySignal.set(null);
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.summary_load_error',
        );
        console.error('Error loading expedition monitoring summary', error);
      },
    });
  }

  clearMonitoringSummary(): void {
    this.summarySignal.set(null);
  }

  reportLocation(location: Omit<LocationReport, 'id'>): void {
    if (!this.canAccessUserRecord(location.touristId)) return;
    if (!this.isValidLocation(location)) {
      this.errorSignal.set('incidents.safety.invalid_location');
      return;
    }
    this.api.createLocation(location).subscribe({
      next: (created) => {
        this.locationsSignal.update((locations) => [created, ...locations]);
        this.errorSignal.set(null);
        this.refresh();
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.location_save_error',
        );
        console.error('Error saving location report', error);
      },
    });
  }

  updateLocation(location: LocationReport): void {
    if (!this.canAccessUserRecord(location.touristId)) return;
    if (!this.isValidLocation(location)) {
      this.errorSignal.set('incidents.safety.invalid_location');
      return;
    }
    this.api.updateLocation(location).subscribe({
      next: (saved) => {
        this.locationsSignal.update((locations) =>
          locations.map((item) => (String(item.id) === String(saved.id) ? saved : item)),
        );
        this.errorSignal.set(null);
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.location_save_error',
        );
        console.error('Error updating location report', error);
      },
    });
  }

  ingestTelemetry(record: NewTelemetryRecord): void {
    if (!this.canAccessUserRecord(record.touristId)) return;
    if (!this.isValidTelemetry(record)) {
      this.errorSignal.set('incidents.safety.invalid_telemetry');
      return;
    }
    this.api.createTelemetry(record).subscribe({
      next: (created) => {
        this.telemetrySignal.update((records) => [created, ...records]);
        this.errorSignal.set(null);
        this.refresh();
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403
            ? 'incidents.access_denied'
            : 'incidents.safety.telemetry_save_error',
        );
        console.error('Error ingesting wearable telemetry', error);
      },
    });
  }

  linkWearable(wearable: NewWearableRecord): void {
    if (!this.canAccessUserRecord(wearable.touristId)) return;
    const deviceId = wearable.deviceId.trim();
    if (!deviceId || !Number.isInteger(wearable.touristId) || wearable.touristId <= 0) {
      this.errorSignal.set('incidents.safety.invalid_wearable');
      return;
    }
    if (this.wearablesSignal().some((item) => item.deviceId === deviceId)) {
      this.errorSignal.set('incidents.safety.wearable_already_linked');
      return;
    }

    this.api.createWearable({ ...wearable, deviceId }).subscribe({
      next: (created) => {
        this.wearablesSignal.update((items) => [created, ...items]);
        this.errorSignal.set(null);
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.wearable_link_error',
        );
        console.error('Error linking wearable', error);
      },
    });
  }

  unlinkWearable(wearable: WearableRecord): void {
    if (!this.roleContext.canDeleteIncident()) {
      this.errorSignal.set('incidents.access_denied');
      return;
    }
    if (!this.canAccessUserRecord(wearable.touristId)) return;
    if (wearable.activeExpeditionId != null) {
      this.errorSignal.set('incidents.safety.wearable_active_expedition');
      return;
    }
    this.api.deleteWearable(wearable.id).subscribe({
      next: () => {
        this.wearablesSignal.update((items) =>
          items.filter((item) => String(item.id) !== String(wearable.id)),
        );
        this.errorSignal.set(null);
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403
            ? 'incidents.access_denied'
            : 'incidents.safety.wearable_unlink_error',
        );
        console.error('Error unlinking wearable', error);
      },
    });
  }

  acknowledgeAlert(alert: SafetyAlert): void {
    if (!this.roleContext.canManageAlerts()) {
      this.errorSignal.set('incidents.access_denied');
      return;
    }
    if (alert.type === 'INCIDENT') {
      const incident = this.incidentStore
        .incidents()
        .find((item) => String(item.id) === String(alert.sourceRecordId));
      if (!incident) return;
      this.incidentStore.updateIncident(
        new Incident({
          id: incident.id,
          uuid: incident.uuid,
          activeTourId: incident.activeTourId,
          reportedByUserId: incident.reportedByUserId,
          description: incident.description,
          latitude: incident.latitude,
          longitude: incident.longitude,
          reportedAt: incident.reportedAt,
          status: IncidentStatus.IN_REVIEW,
          severity: incident.severity,
          isSynced: incident.isSynced,
          resolutionNote: incident.resolutionNote,
          reporterRole: incident.reporterRole,
        }),
      );
      return;
    }
    this.transitionAlert(alert, 'acknowledge');
  }

  resolveAlert(alert: SafetyAlert): void {
    if (!this.roleContext.canManageAlerts()) {
      this.errorSignal.set('incidents.access_denied');
      return;
    }
    this.transitionAlert(alert, 'resolve');
  }

  exportExpeditionReport(expeditionId: number): Observable<Blob> {
    if (!this.roleContext.canExportCsv()) {
      this.errorSignal.set('incidents.access_denied');
      return throwError(() => new Error('Current role cannot export monitoring reports.'));
    }
    return this.api.exportMonitoringCsv(expeditionId);
  }

  private transitionAlert(alert: SafetyAlert, action: 'acknowledge' | 'resolve'): void {
    const request =
      action === 'acknowledge' ? this.api.acknowledgeAlert(alert) : this.api.resolveAlert(alert);
    request.subscribe({
      next: (saved) => {
        this.alertsSignal.update((alerts) =>
          alerts.map((item) => (String(item.id) === String(saved.id) ? saved : item)),
        );
        this.errorSignal.set(null);
      },
      error: (error) => {
        this.errorSignal.set(
          error.status === 403 ? 'incidents.access_denied' : 'incidents.safety.alert_update_error',
        );
        console.error(`Error ${action}ing safety alert`, error);
      },
    });
  }

  private setData(data: SafetyMonitoringData): void {
    this.locationsSignal.set(data.locations);
    this.alertsSignal.set(data.alerts);
    this.telemetrySignal.set(data.telemetry);
    this.wearablesSignal.set(data.wearables);
  }

  private scopeToActor<T extends { touristId: number }>(records: T[]): T[] {
    if (this.roleContext.capabilities().canViewAllRecords) return records;
    const userId = this.roleContext.userId();
    return userId === null ? [] : records.filter((record) => record.touristId === userId);
  }

  private canAccessUserRecord(userId: number): boolean {
    if (this.roleContext.capabilities().canViewAllRecords || userId === this.roleContext.userId()) {
      return true;
    }
    this.errorSignal.set('incidents.access_denied');
    return false;
  }

  private toIncidentAlert(incident: Incident): SafetyAlert {
    return {
      id: `incident-${incident.id}`,
      incidentId: incident.id,
      expeditionId: incident.activeTourId,
      touristId: incident.reportedByUserId,
      type: 'INCIDENT',
      severity: incident.severity,
      message: incident.description,
      createdAt: incident.reportedAt,
      status:
        incident.status === IncidentStatus.IN_REVIEW
          ? 'ACKNOWLEDGED'
          : incident.status === IncidentStatus.RESOLVED || incident.status === IncidentStatus.CLOSED
            ? 'RESOLVED'
            : 'ACTIVE',
      sourceRecordId: incident.id,
    };
  }

  private isValidLocation(location: Omit<LocationReport, 'id'>): boolean {
    return (
      Number.isInteger(location.expeditionId) &&
      location.expeditionId > 0 &&
      Number.isInteger(location.touristId) &&
      location.touristId > 0 &&
      this.isValidCoordinates(location.latitude, location.longitude) &&
      ((location.expectedLatitude === undefined && location.expectedLongitude === undefined) ||
        (location.expectedLatitude !== undefined &&
          location.expectedLongitude !== undefined &&
          this.isValidCoordinates(location.expectedLatitude, location.expectedLongitude))) &&
      Number.isFinite(Date.parse(location.recordedAt))
    );
  }

  private isValidTelemetry(record: NewTelemetryRecord): boolean {
    return (
      Number.isInteger(record.expeditionId) &&
      record.expeditionId > 0 &&
      Number.isInteger(record.touristId) &&
      record.touristId > 0 &&
      Number.isFinite(record.heartRate) &&
      record.heartRate >= 1 &&
      record.heartRate <= 300 &&
      Number.isFinite(record.bloodOxygen) &&
      record.bloodOxygen >= 0 &&
      record.bloodOxygen <= 100 &&
      (record.connectivity === 'CONNECTED' || record.connectivity === 'DISCONNECTED') &&
      Number.isFinite(Date.parse(record.recordedAt))
    );
  }

  private isValidCoordinates(latitude: number, longitude: number): boolean {
    return (
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180
    );
  }
}
