import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SafetyRoleContext } from '../application/safety-role.context';
import {
  LocationReport,
  NewLocationReport,
  NewSafetyAlert,
  NewTelemetryRecord,
  NewWearableRecord,
  SafetyAlert,
  SafetyAlertType,
  TelemetryRecord,
  WearableRecord,
} from '../domain/model/safety-records';

type AlertStatus = SafetyAlert['status'];
type Connectivity = TelemetryRecord['connectivity'];

interface LocationResource {
  id: string | number;
  expeditionId?: number | null;
  userId?: number | null;
  latitude: number;
  longitude: number;
  distanceFromRouteMeters?: number | null;
  heartRate?: number | null;
  bloodOxygen?: number | null;
  connectivity?: string | null;
  lastSyncAt?: string | null;
  activeAlerts?: EvaluatedAlertResource[];
}

interface EvaluatedAlertResource {
  type: SafetyAlertType;
  status: AlertStatus;
  message: string;
}

interface AlertResource {
  id: string | number;
  expeditionId?: number | null;
  userId?: number | null;
  incidentId?: number | null;
  type: SafetyAlertType;
  status: AlertStatus;
  message: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
}

interface TelemetryResource {
  id: string | number;
  expeditionId?: number | null;
  userId?: number | null;
  heartRate?: number | null;
  bloodOxygen?: number | null;
  connectivity?: string | null;
  recordedAt: string;
}

interface WearableResource {
  id: string | number;
  expeditionId?: number | null;
  userId?: number | null;
  deviceSerial: string;
  batteryLevel?: number | null;
  status: string;
  lastSyncedAt?: string | null;
}

export interface SafetyMonitoringData {
  locations: LocationReport[];
  alerts: SafetyAlert[];
  telemetry: TelemetryRecord[];
  wearables: WearableRecord[];
}

@Injectable({ providedIn: 'root' })
export class SafetyMonitoringApi {
  private readonly http = inject(HttpClient);
  private readonly roleContext = inject(SafetyRoleContext);
  private readonly apiBase = environment.tourmateProviderApiBaseUrl.replace(/\/+$/, '');
  private readonly locationsUrl = `${this.apiBase}/locations`;
  private readonly alertsUrl = `${this.apiBase}/alerts`;
  private readonly telemetryUrl = `${this.apiBase}/telemetry`;
  private readonly wearablesUrl = `${this.apiBase}/wearables`;
  private readonly summaryUrl = `${this.apiBase}/safety-monitoring`;

  getSafetyData(): Observable<SafetyMonitoringData> {
    const options = { headers: this.roleContext.requestHeaders() };
    return forkJoin({
      locations: this.http.get<LocationResource[]>(this.locationsUrl, options),
      alerts: this.http.get<AlertResource[]>(this.alertsUrl, options),
      telemetry: this.http.get<TelemetryResource[]>(this.telemetryUrl, options),
      wearables: this.http.get<WearableResource[]>(this.wearablesUrl, options),
    }).pipe(
      map(({ locations, alerts, telemetry, wearables }) => ({
        locations: locations.map((resource) => this.toLocation(resource)),
        alerts: [
          ...alerts.map((resource) => this.toAlert(resource)),
          ...locations.flatMap((location) =>
            (location.activeAlerts ?? []).map((alert) => this.toEvaluatedAlert(location, alert)),
          ),
        ],
        telemetry: telemetry.map((resource) => this.toTelemetry(resource)),
        wearables: wearables.map((resource) => this.toWearable(resource)),
      })),
    );
  }

  getMonitoringSummary(expeditionId: number): Observable<SafetyMonitoringData> {
    const options = { headers: this.roleContext.requestHeaders() };
    return this.http
      .get<{
        locations: LocationResource[];
        alerts: AlertResource[];
        telemetry: TelemetryResource[];
        wearables: WearableResource[];
      }>(`${this.summaryUrl}/summary/${expeditionId}`, options)
      .pipe(
        map((summary) => ({
          locations: summary.locations.map((resource) => this.toLocation(resource)),
          alerts: summary.alerts.map((resource) => this.toAlert(resource)),
          telemetry: summary.telemetry.map((resource) => this.toTelemetry(resource)),
          wearables: summary.wearables.map((resource) => this.toWearable(resource)),
        })),
      );
  }

  exportMonitoringCsv(expeditionId: number): Observable<Blob> {
    return this.http.get(`${this.summaryUrl}/export/${expeditionId}.csv`, {
      headers: this.roleContext.requestHeaders(),
      responseType: 'blob',
    });
  }

  createLocation(location: NewLocationReport): Observable<LocationReport> {
    const body = this.toLocationRequest(location);
    return this.http
      .post<LocationResource>(this.locationsUrl, body, {
        headers: this.roleContext.requestHeaders(),
      })
      .pipe(map((resource) => this.toLocation(resource)));
  }

  updateLocation(location: LocationReport): Observable<LocationReport> {
    return this.http
      .put<LocationResource>(
        `${this.locationsUrl}/${location.id}`,
        this.toLocationRequest(location),
        {
          headers: this.roleContext.requestHeaders(),
        },
      )
      .pipe(map((resource) => this.toLocation(resource)));
  }

  createAlert(alert: NewSafetyAlert): Observable<SafetyAlert> {
    return this.http
      .post<AlertResource>(
        this.alertsUrl,
        {
          expeditionId: alert.expeditionId,
          userId: alert.touristId,
          incidentId: alert.incidentId,
          type: alert.type,
          message: alert.message,
        },
        { headers: this.roleContext.requestHeaders() },
      )
      .pipe(map((resource) => this.toAlert(resource)));
  }

  acknowledgeAlert(alert: SafetyAlert): Observable<SafetyAlert> {
    return this.transitionAlert(alert.id, 'acknowledge');
  }

  resolveAlert(alert: SafetyAlert): Observable<SafetyAlert> {
    return this.transitionAlert(alert.id, 'resolve');
  }

  createTelemetry(record: NewTelemetryRecord): Observable<TelemetryRecord> {
    return this.http
      .post<TelemetryResource>(
        this.telemetryUrl,
        {
          expeditionId: record.expeditionId,
          userId: record.touristId,
          heartRate: record.heartRate,
          bloodOxygen: record.bloodOxygen,
          connectivity: record.connectivity,
          distanceFromRouteMeters: record.distanceFromRouteMeters,
          recordedAt: record.recordedAt,
        },
        { headers: this.roleContext.requestHeaders() },
      )
      .pipe(map((resource) => this.toTelemetry(resource)));
  }

  createWearable(wearable: NewWearableRecord): Observable<WearableRecord> {
    return this.http
      .post<WearableResource>(
        this.wearablesUrl,
        {
          expeditionId: wearable.activeExpeditionId,
          userId: wearable.touristId,
          deviceSerial: wearable.deviceId,
          batteryLevel: wearable.batteryLevel,
          status: wearable.connectivity === 'CONNECTED' ? 'ACTIVE' : 'DISCONNECTED',
          lastSyncedAt: wearable.lastSyncAt,
        },
        { headers: this.roleContext.requestHeaders() },
      )
      .pipe(map((resource) => this.toWearable(resource)));
  }

  deleteWearable(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.wearablesUrl}/${id}`, {
      headers: this.roleContext.requestHeaders(),
    });
  }

  private transitionAlert(
    id: string | number,
    action: 'acknowledge' | 'resolve',
  ): Observable<SafetyAlert> {
    return this.http
      .patch<AlertResource>(`${this.alertsUrl}/${id}/${action}`, null, {
        headers: this.roleContext.requestHeaders(),
      })
      .pipe(map((resource) => this.toAlert(resource)));
  }

  private toLocationRequest(
    location: Omit<LocationReport, 'id'>,
  ): Record<string, number | string | null> {
    return {
      expeditionId: location.expeditionId,
      userId: location.touristId,
      latitude: location.latitude,
      longitude: location.longitude,
      distanceFromRouteMeters:
        location.distanceFromRouteMeters ??
        (location.expectedLatitude !== undefined && location.expectedLongitude !== undefined
          ? this.distanceInMeters(
              location.latitude,
              location.longitude,
              location.expectedLatitude,
              location.expectedLongitude,
            )
          : null),
      heartRate: null,
      bloodOxygen: null,
      connectivity: null,
      lastSyncAt: location.recordedAt,
    };
  }

  private toLocation(resource: LocationResource): LocationReport {
    return {
      id: resource.id,
      expeditionId: Number(resource.expeditionId ?? 0),
      touristId: Number(resource.userId ?? 0),
      latitude: Number(resource.latitude),
      longitude: Number(resource.longitude),
      recordedAt: resource.lastSyncAt ?? '',
      ...(resource.distanceFromRouteMeters != null
        ? { distanceFromRouteMeters: Number(resource.distanceFromRouteMeters) }
        : {}),
    };
  }

  private toAlert(resource: AlertResource): SafetyAlert {
    return {
      id: resource.id,
      ...(resource.incidentId != null ? { incidentId: Number(resource.incidentId) } : {}),
      expeditionId: Number(resource.expeditionId ?? 0),
      touristId: Number(resource.userId ?? 0),
      type: resource.type,
      severity: this.severityFor(resource.type),
      message: resource.message,
      status: resource.status,
      sourceRecordId: resource.incidentId ?? resource.id,
    };
  }

  private toEvaluatedAlert(location: LocationResource, alert: EvaluatedAlertResource): SafetyAlert {
    return {
      id: `location-${location.id}-${alert.type}`,
      expeditionId: Number(location.expeditionId ?? 0),
      touristId: Number(location.userId ?? 0),
      type: alert.type,
      severity: this.severityFor(alert.type),
      message: alert.message,
      status: alert.status,
      sourceRecordId: location.id,
    };
  }

  private toTelemetry(resource: TelemetryResource): TelemetryRecord {
    return {
      id: resource.id,
      expeditionId: Number(resource.expeditionId ?? 0),
      touristId: Number(resource.userId ?? 0),
      heartRate: Number(resource.heartRate ?? 0),
      bloodOxygen: Number(resource.bloodOxygen ?? 0),
      connectivity: this.toConnectivity(resource.connectivity),
      recordedAt: resource.recordedAt,
    };
  }

  private toWearable(resource: WearableResource): WearableRecord {
    return {
      id: resource.id,
      deviceId: resource.deviceSerial,
      touristId: Number(resource.userId ?? 0),
      batteryLevel: Number(resource.batteryLevel ?? 0),
      connectivity: this.toConnectivity(resource.status),
      lastSyncAt: resource.lastSyncedAt ?? '',
      activeExpeditionId: resource.expeditionId == null ? null : Number(resource.expeditionId),
    };
  }

  private toConnectivity(value: string | null | undefined): Connectivity {
    return value?.toUpperCase() === 'DISCONNECTED' ? 'DISCONNECTED' : 'CONNECTED';
  }

  private severityFor(type: SafetyAlertType): SafetyAlert['severity'] {
    return type === 'HEALTH_CRITICAL' ? 'CRITICAL' : 'HIGH';
  }

  private distanceInMeters(
    latitudeA: number,
    longitudeA: number,
    latitudeB: number,
    longitudeB: number,
  ): number {
    const radians = (degrees: number) => (degrees * Math.PI) / 180;
    const latitudeDelta = radians(latitudeB - latitudeA);
    const longitudeDelta = radians(longitudeB - longitudeA);
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(latitudeA)) *
        Math.cos(radians(latitudeB)) *
        Math.sin(longitudeDelta / 2) ** 2;
    return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
