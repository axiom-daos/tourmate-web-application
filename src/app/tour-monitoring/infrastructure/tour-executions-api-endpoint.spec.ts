import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { resolveMonitoringErrorI18nKey } from '../domain/model/tour-execution.models';
import { TourMonitoringApi } from './tour-monitoring-api';

describe('TourMonitoringApi - TourExecutions endpoints', () => {
  let api: TourMonitoringApi;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderTourExecutionsEndpointPath}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), TourMonitoringApi],
    });
    api = TestBed.inject(TourMonitoringApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call POST /api/v1/tour-executions/{id}/start with actor headers', () => {
    api.startTourExecution(5, { userId: 2, roles: ['ROLE_TOUR_GUIDE'] }).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/5/start`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('X-Actor-Id')).toBe('2');
    expect(req.request.headers.get('X-Actor-Roles')).toBe('ROLE_TOUR_GUIDE');
    req.flush({ id: 5, status: 'IN_PROGRESS' });
  });

  it('should call GET /api/v1/tour-executions/active with query filter parameters', () => {
    api
      .getActiveTourExecutions(
        { status: 'IN_PROGRESS', riskLevel: 'HIGH', guideId: 2, page: 0, size: 10 },
        { userId: 1, roles: ['ROLE_ADMIN'] },
      )
      .subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${baseUrl}/active` &&
        r.params.get('status') === 'IN_PROGRESS' &&
        r.params.get('riskLevel') === 'HIGH' &&
        r.params.get('guideId') === '2',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 });
  });

  it('should map domain error codes from ProblemDetail to i18n keys', () => {
    expect(
      resolveMonitoringErrorI18nKey({
        status: 422,
        error: { errorCode: 'INSUFFICIENT_CHECK_INS' },
      }),
    ).toBe('tourExecution.errors.INSUFFICIENT_CHECK_INS');

    expect(
      resolveMonitoringErrorI18nKey({
        status: 409,
        error: { code: 'INVALID_STATE_TRANSITION' },
      }),
    ).toBe('tourExecution.errors.INVALID_STATE_TRANSITION');
  });
});
