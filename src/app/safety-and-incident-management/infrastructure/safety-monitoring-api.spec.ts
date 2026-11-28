import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { SafetyRoleContext } from '../application/safety-role.context';
import { SafetyMonitoringApi } from './safety-monitoring-api';

describe('SafetyMonitoringApi', () => {
  let api: SafetyMonitoringApi;
  let httpMock: HttpTestingController;
  let roleContext: SafetyRoleContext;
  const apiBase = environment.tourmateProviderApiBaseUrl.replace(/\/+$/, '');
  const currentDate = '2026-10-01T09:20:00.000Z';

  beforeEach(() => {
    localStorage.removeItem('tourmate_active_role');
    localStorage.removeItem('tourmate_user_id');
    localStorage.removeItem('token');
    TestBed.configureTestingModule({
      providers: [SafetyMonitoringApi, provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(SafetyMonitoringApi);
    roleContext = TestBed.inject(SafetyRoleContext);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads records from the backend resource endpoints and maps backend field names', () => {
    let response: unknown;
    api.getSafetyData().subscribe((data) => (response = data));

    const locations = httpMock.expectOne(`${apiBase}/locations`);
    const alerts = httpMock.expectOne(`${apiBase}/alerts`);
    const telemetry = httpMock.expectOne(`${apiBase}/telemetry`);
    const wearables = httpMock.expectOne(`${apiBase}/wearables`);
    [locations, alerts, telemetry, wearables].forEach((request) => {
      expect(request.request.method).toBe('GET');
      expect(request.request.headers.get('X-Safety-Role')).toBe(
        environment.production ? null : 'ROLE_ADMIN',
      );
    });

    locations.flush([
      {
        id: 11,
        expeditionId: 12,
        userId: 7,
        latitude: -13.156,
        longitude: -72.526,
        distanceFromRouteMeters: 630,
        lastSyncAt: currentDate,
        activeAlerts: [{ type: 'ROUTE_DEVIATION', status: 'ACTIVE', message: 'Route deviation' }],
      },
    ]);
    alerts.flush([
      {
        id: 21,
        expeditionId: 12,
        userId: 7,
        incidentId: 31,
        type: 'HEALTH_CRITICAL',
        status: 'ACKNOWLEDGED',
        message: 'Critical vitals',
        acknowledgedAt: currentDate,
        resolvedAt: null,
      },
    ]);
    telemetry.flush([
      {
        id: 41,
        expeditionId: 12,
        userId: 7,
        heartRate: 82,
        bloodOxygen: 98,
        connectivity: 'CONNECTED',
        recordedAt: currentDate,
      },
    ]);
    wearables.flush([
      {
        id: 51,
        expeditionId: 12,
        userId: 7,
        deviceSerial: 'device-7',
        batteryLevel: 90,
        status: 'ACTIVE',
        lastSyncedAt: currentDate,
      },
    ]);

    expect(response).toEqual({
      locations: [
        {
          id: 11,
          expeditionId: 12,
          touristId: 7,
          latitude: -13.156,
          longitude: -72.526,
          recordedAt: currentDate,
          distanceFromRouteMeters: 630,
        },
      ],
      alerts: [
        expect.objectContaining({
          id: 21,
          incidentId: 31,
          touristId: 7,
          severity: 'CRITICAL',
          status: 'ACKNOWLEDGED',
        }),
        expect.objectContaining({
          id: 'location-11-ROUTE_DEVIATION',
          type: 'ROUTE_DEVIATION',
          status: 'ACTIVE',
        }),
      ],
      telemetry: [
        {
          id: 41,
          expeditionId: 12,
          touristId: 7,
          heartRate: 82,
          bloodOxygen: 98,
          connectivity: 'CONNECTED',
          recordedAt: currentDate,
        },
      ],
      wearables: [
        {
          id: 51,
          deviceId: 'device-7',
          touristId: 7,
          batteryLevel: 90,
          connectivity: 'CONNECTED',
          lastSyncAt: currentDate,
          activeExpeditionId: 12,
        },
      ],
    });
  });

  it('creates and updates locations using the backend location request contract', () => {
    api
      .createLocation({
        expeditionId: 12,
        touristId: 7,
        latitude: 0.01,
        longitude: 0,
        expectedLatitude: 0,
        expectedLongitude: 0,
        recordedAt: currentDate,
      })
      .subscribe();

    const create = httpMock.expectOne(`${apiBase}/locations`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(
      expect.objectContaining({
        expeditionId: 12,
        userId: 7,
        latitude: 0.01,
        longitude: 0,
        distanceFromRouteMeters: expect.any(Number),
        lastSyncAt: currentDate,
      }),
    );
    expect(create.request.body.expectedLatitude).toBeUndefined();
    create.flush({
      id: 11,
      expeditionId: 12,
      userId: 7,
      latitude: 0.01,
      longitude: 0,
      distanceFromRouteMeters: 1112,
      lastSyncAt: currentDate,
      activeAlerts: [],
    });

    api
      .updateLocation({
        id: 11,
        expeditionId: 12,
        touristId: 7,
        latitude: 0.02,
        longitude: 0,
        recordedAt: currentDate,
      })
      .subscribe();
    const update = httpMock.expectOne(`${apiBase}/locations/11`);
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual(
      expect.objectContaining({ expeditionId: 12, userId: 7, latitude: 0.02 }),
    );
    update.flush({
      id: 11,
      expeditionId: 12,
      userId: 7,
      latitude: 0.02,
      longitude: 0,
      lastSyncAt: currentDate,
      activeAlerts: [],
    });
  });

  it('uses backend alert actions and records to create telemetry and wearables', () => {
    const alert = {
      id: 21,
      expeditionId: 12,
      touristId: 7,
      type: 'HEALTH_CRITICAL' as const,
      severity: 'CRITICAL' as const,
      message: 'Critical vitals',
      status: 'ACTIVE' as const,
    };
    api.acknowledgeAlert(alert).subscribe();
    const acknowledge = httpMock.expectOne(`${apiBase}/alerts/21/acknowledge`);
    expect(acknowledge.request.method).toBe('PATCH');
    acknowledge.flush({
      ...alert,
      userId: 7,
      acknowledgedAt: currentDate,
      resolvedAt: null,
    });

    api
      .createTelemetry({
        expeditionId: 12,
        touristId: 7,
        heartRate: 130,
        bloodOxygen: 88,
        connectivity: 'CONNECTED',
        recordedAt: currentDate,
      })
      .subscribe();
    const telemetry = httpMock.expectOne(`${apiBase}/telemetry`);
    expect(telemetry.request.method).toBe('POST');
    expect(telemetry.request.body).toEqual(
      expect.objectContaining({
        expeditionId: 12,
        userId: 7,
        heartRate: 130,
        bloodOxygen: 88,
        recordedAt: currentDate,
      }),
    );
    expect(telemetry.request.body.wearableId).toBeUndefined();
    telemetry.flush({
      id: 41,
      expeditionId: 12,
      userId: 7,
      heartRate: 130,
      bloodOxygen: 88,
      connectivity: 'CONNECTED',
      recordedAt: currentDate,
    });

    api
      .createWearable({
        deviceId: 'device-7',
        touristId: 7,
        batteryLevel: 80,
        connectivity: 'DISCONNECTED',
        lastSyncAt: currentDate,
        activeExpeditionId: 12,
      })
      .subscribe();
    const wearable = httpMock.expectOne(`${apiBase}/wearables`);
    expect(wearable.request.method).toBe('POST');
    expect(wearable.request.body).toEqual({
      expeditionId: 12,
      userId: 7,
      deviceSerial: 'device-7',
      batteryLevel: 80,
      status: 'DISCONNECTED',
      lastSyncedAt: currentDate,
    });
    wearable.flush({
      id: 51,
      expeditionId: 12,
      userId: 7,
      deviceSerial: 'device-7',
      batteryLevel: 80,
      status: 'DISCONNECTED',
      lastSyncedAt: currentDate,
    });
  });

  it('uses summary and CSV export endpoints for the selected expedition', () => {
    api.getMonitoringSummary(12).subscribe();
    const summary = httpMock.expectOne(`${apiBase}/safety-monitoring/summary/12`);
    expect(summary.request.method).toBe('GET');
    summary.flush({ locations: [], alerts: [], telemetry: [], wearables: [] });

    api.exportMonitoringCsv(12).subscribe();
    const report = httpMock.expectOne(`${apiBase}/safety-monitoring/export/12.csv`);
    expect(report.request.method).toBe('GET');
    report.flush(new Blob(['recordType,id']));

    roleContext.setRole('ROLE_USER');
    api.exportMonitoringCsv(13).subscribe();
    expect(
      httpMock
        .expectOne(`${apiBase}/safety-monitoring/export/13.csv`)
        .request.headers.get('X-Safety-Role'),
    ).toBe(environment.production ? null : 'ROLE_USER');
  });
});
