import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { SafetyRoleContext } from './safety-role.context';
import { SafetyMonitoringStore } from './safety-monitoring.store';

describe('SafetyMonitoringStore', () => {
  let store: SafetyMonitoringStore;
  let httpMock: HttpTestingController;
  let roleContext: SafetyRoleContext;
  const apiBase = environment.tourmateProviderApiBaseUrl.replace(/\/+$/, '');
  const currentDate = new Date().toISOString();
  const dataEndpoints = ['/locations', '/alerts', '/telemetry', '/wearables'];

  beforeEach(() => {
    localStorage.removeItem('tourmate_active_role');
    localStorage.removeItem('tourmate_user_id');
    localStorage.removeItem('tourmate_offline_incidents');
    TestBed.configureTestingModule({
      providers: [SafetyMonitoringStore, provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SafetyMonitoringStore);
    roleContext = TestBed.inject(SafetyRoleContext);
    httpMock = TestBed.inject(HttpTestingController);

    httpMock.match(() => true).forEach((request) => request.flush([]));
  });

  afterEach(() => {
    httpMock
      .match(() => true)
      .forEach((request) => {
        if (!request.cancelled) request.flush([]);
      });
    httpMock.verify();
  });

  it('loads records through the backend collections and maps user IDs to participant IDs', () => {
    store.refresh();
    const requests = dataEndpoints.map((endpoint) => httpMock.expectOne(`${apiBase}${endpoint}`));
    requests[0].flush([
      {
        id: 11,
        expeditionId: 12,
        userId: 7,
        latitude: 12.345,
        longitude: -76.543,
        lastSyncAt: currentDate,
        activeAlerts: [],
      },
    ]);
    requests[1].flush([
      {
        id: 21,
        expeditionId: 12,
        userId: 7,
        type: 'HEALTH_CRITICAL',
        status: 'ACTIVE',
        message: 'Critical vitals',
      },
    ]);
    requests[2].flush([
      {
        id: 41,
        expeditionId: 12,
        userId: 7,
        heartRate: 120,
        bloodOxygen: 88,
        connectivity: 'DISCONNECTED',
        recordedAt: currentDate,
      },
    ]);
    requests[3].flush([
      {
        id: 51,
        expeditionId: 12,
        userId: 7,
        deviceSerial: 'serial-7',
        batteryLevel: 80,
        status: 'ACTIVE',
        lastSyncedAt: currentDate,
      },
    ]);

    expect(store.locations()[0]).toEqual({
      id: 11,
      expeditionId: 12,
      touristId: 7,
      latitude: 12.345,
      longitude: -76.543,
      recordedAt: currentDate,
    });
    expect(store.activeAlerts()).toHaveLength(1);
    expect(store.latestTelemetry()[0].heartRate).toBe(120);
    expect(store.wearables()[0].deviceId).toBe('serial-7');
  });

  it('saves valid locations and reloads server-evaluated alerts', () => {
    store.reportLocation({
      expeditionId: 12,
      touristId: 7,
      latitude: 0.01,
      longitude: 0,
      expectedLatitude: 0,
      expectedLongitude: 0,
      recordedAt: currentDate,
    });
    const request = httpMock.expectOne(`${apiBase}/locations`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.userId).toBe(7);
    expect(request.request.body.distanceFromRouteMeters).toBeGreaterThan(500);
    request.flush({
      id: 11,
      expeditionId: 12,
      userId: 7,
      latitude: 0.01,
      longitude: 0,
      distanceFromRouteMeters: 1112,
      lastSyncAt: currentDate,
      activeAlerts: [],
    });

    dataEndpoints.forEach((endpoint) => {
      httpMock.expectOne(`${apiBase}${endpoint}`).flush([]);
    });
    expect(store.error()).toBeNull();
  });

  it('rejects invalid coordinates before contacting the backend', () => {
    store.reportLocation({
      expeditionId: 12,
      touristId: 7,
      latitude: 91,
      longitude: 0,
      recordedAt: currentDate,
    });

    expect(store.error()).toBe('incidents.safety.invalid_location');
    httpMock.expectNone(`${apiBase}/locations`);
  });

  it('records telemetry directly and refreshes the backend-generated alerts', () => {
    store.ingestTelemetry({
      expeditionId: 12,
      touristId: 7,
      heartRate: 130,
      bloodOxygen: 88,
      connectivity: 'CONNECTED',
      recordedAt: currentDate,
    });

    const telemetryRequest = httpMock.expectOne(`${apiBase}/telemetry`);
    expect(telemetryRequest.request.method).toBe('POST');
    expect(telemetryRequest.request.body).toEqual(
      expect.objectContaining({ userId: 7, heartRate: 130, bloodOxygen: 88 }),
    );
    telemetryRequest.flush({
      id: 41,
      expeditionId: 12,
      userId: 7,
      heartRate: 130,
      bloodOxygen: 88,
      connectivity: 'CONNECTED',
      recordedAt: currentDate,
    });
    dataEndpoints.forEach((endpoint) => {
      const refreshRequest = httpMock.expectOne(`${apiBase}${endpoint}`);
      if (endpoint === '/telemetry') {
        refreshRequest.flush([
          {
            id: 41,
            expeditionId: 12,
            userId: 7,
            heartRate: 130,
            bloodOxygen: 88,
            connectivity: 'CONNECTED',
            recordedAt: currentDate,
          },
        ]);
      } else if (endpoint === '/alerts') {
        refreshRequest.flush([
          {
            id: 21,
            expeditionId: 12,
            userId: 7,
            type: 'HEALTH_CRITICAL',
            status: 'ACTIVE',
            message: 'Critical vitals',
          },
        ]);
      } else {
        refreshRequest.flush([]);
      }
    });
    expect(store.telemetry()).toHaveLength(1);
    expect(store.activeAlerts()).toHaveLength(1);
  });

  it('creates wearables at the backend wearables endpoint', () => {
    store.linkWearable({
      deviceId: 'serial-7',
      touristId: 7,
      batteryLevel: 80,
      connectivity: 'CONNECTED',
      lastSyncAt: currentDate,
      activeExpeditionId: 12,
    });

    const request = httpMock.expectOne(`${apiBase}/wearables`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(
      expect.objectContaining({ deviceSerial: 'serial-7', userId: 7, status: 'ACTIVE' }),
    );
    request.flush({
      id: 51,
      expeditionId: 12,
      userId: 7,
      deviceSerial: 'serial-7',
      batteryLevel: 80,
      status: 'ACTIVE',
      lastSyncedAt: currentDate,
    });
    expect(store.wearables()[0].deviceId).toBe('serial-7');
  });

  it('denies standard users alert actions and CSV requests in the UI', () => {
    roleContext.setRole('ROLE_USER');
    roleContext.setUserId(7);
    store['locationsSignal'].set([
      {
        id: 11,
        expeditionId: 12,
        touristId: 7,
        latitude: 0,
        longitude: 0,
        recordedAt: currentDate,
      },
      {
        id: 12,
        expeditionId: 12,
        touristId: 8,
        latitude: 0,
        longitude: 0,
        recordedAt: currentDate,
      },
    ]);
    expect(store.visibleLocations().map((location) => location.touristId)).toEqual([7]);
    const alert = {
      id: 21,
      expeditionId: 12,
      touristId: 7,
      type: 'HEALTH_CRITICAL' as const,
      severity: 'CRITICAL' as const,
      message: 'Critical vitals',
      status: 'ACTIVE' as const,
    };

    store.acknowledgeAlert(alert);
    expect(store.error()).toBe('incidents.access_denied');
    httpMock.expectNone(`${apiBase}/alerts/21/acknowledge`);

    store.exportExpeditionReport(12).subscribe({ error: () => undefined });
    expect(store.error()).toBe('incidents.access_denied');
    httpMock.expectNone(`${apiBase}/safety-monitoring/export/12.csv`);
  });
});
