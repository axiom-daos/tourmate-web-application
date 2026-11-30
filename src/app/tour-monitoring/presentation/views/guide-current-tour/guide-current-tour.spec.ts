import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { Profile } from '../../../../profiles/domain/model/profile.entity';
import { ProfilesStore } from '../../../../profiles/application/profiles.store';
import { LiveUpdatesPort } from '../../../application/live-updates.port';
import { TourMonitoringStore } from '../../../application/tour-monitoring.store';
import {
  ParticipantsStatusView,
  TourExecutionLiveView,
} from '../../../domain/model/tour-execution.models';
import { TourMonitoringApi } from '../../../infrastructure/tour-monitoring-api';
import { GuideCurrentTour } from './guide-current-tour';

class ImmediateLiveUpdatesStub extends LiveUpdatesPort {
  override watch<T>(loader: () => Observable<T>): Observable<T> {
    return loader();
  }
}

describe('GuideCurrentTour', () => {
  let fixture: ComponentFixture<GuideCurrentTour>;
  let component: GuideCurrentTour;

  const sampleLive: TourExecutionLiveView = {
    id: 10,
    tourId: 1,
    guideId: 2,
    bookingId: 100,
    status: 'IN_PROGRESS',
    riskLevel: 'MODERATE',
    currentLatitude: -13.5167,
    currentLongitude: -71.9788,
    scheduledStartAt: '2026-12-01T08:00:00Z',
    startedAt: '2026-12-01T08:05:00Z',
    pausedAt: null,
    pauseReason: null,
    currentDelayMinutes: 0,
    checkedInCount: 1,
    totalParticipants: 2,
    nextCheckpoint: {
      id: 1,
      name: 'Plaza de Armas',
      sequenceOrder: 1,
      latitude: -13.5167,
      longitude: -71.9788,
      expectedArrival: '2026-12-01T08:30:00Z',
      latestAllowedArrival: '2026-12-01T08:45:00Z',
      reached: false,
      reachedAt: null,
      delayMinutes: 0,
      delayedBeyondTolerance: false,
    },
    checkpoints: [],
    incidents: [],
    activeAlerts: [],
  };

  const sampleParticipants: ParticipantsStatusView = {
    tourExecutionId: 10,
    presentCount: 1,
    absentCount: 0,
    pendingCount: 1,
    participants: [
      {
        participantId: 101,
        touristId: 3,
        bookingId: 100,
        status: 'PRESENT',
        checkedInAt: '2026-12-01T07:55:00Z',
        touristName: 'Carlos Mendoza',
      },
      {
        participantId: 102,
        touristId: 4,
        bookingId: 100,
        status: 'PENDING',
        checkedInAt: null,
      },
    ],
  };

  let mockApi: {
    getGuideCurrentTour: ReturnType<typeof vi.fn>;
    getTourExecutionParticipantsStatus: ReturnType<typeof vi.fn>;
    reachCheckpoint: ReturnType<typeof vi.fn>;
    startTourExecution: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockApi = {
      getGuideCurrentTour: vi.fn().mockReturnValue(of(sampleLive)),
      getTourExecutionParticipantsStatus: vi.fn().mockReturnValue(of(sampleParticipants)),
      reachCheckpoint: vi.fn().mockReturnValue(of(sampleLive.nextCheckpoint)),
      startTourExecution: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [GuideCurrentTour],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: TourMonitoringApi, useValue: mockApi },
        {
          provide: ProfilesStore,
          useValue: {
            ensureLoaded: vi.fn(),
            profiles: () => [
              new Profile({
                id: 4,
                firstName: 'Lucía',
                lastName: 'Fernández',
                email: 'lucia.fernandez@tourmate.pe',
                userId: 4,
              }),
            ],
          },
        },
        {
          provide: TourMonitoringStore,
          useValue: {
            activeExpeditionOptions: () => [],
            selectedActiveTour: () => null,
            selectedSchedule: () => null,
            routeCheckpoints: () => [],
            participantsForTour: () => [],
            selectActiveTour: vi.fn(),
          },
        },
      ],
    })
      .overrideComponent(GuideCurrentTour, {
        set: {
          providers: [{ provide: LiveUpdatesPort, useClass: ImmediateLiveUpdatesStub }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(GuideCurrentTour);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render live state and enable reach-checkpoint & SOS buttons when IN_PROGRESS', () => {
    expect(component['canStart']()).toBe(false);
    expect(component['canReachCheckpoint']()).toBe(true);
    expect(component['canComplete']()).toBe(true);
    expect(component['canTriggerSos']()).toBe(true);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Plaza de Armas');
    expect(compiled.textContent).toContain('Carlos Mendoza');
    expect(compiled.textContent).toContain('Lucía Fernández');
  });

  it('should disable complete button when an unresolved CRITICAL incident exists', () => {
    component['liveExecution'].set({
      ...sampleLive,
      incidents: [
        {
          id: 1,
          type: 'MEDICAL',
          severity: 'CRITICAL',
          status: 'OPEN',
          description: 'Critical emergency',
          latitude: null,
          longitude: null,
          reportedById: 3,
          reportedByRole: 'TOURIST',
          resolutionNotes: null,
          reportedAt: '2026-12-01T08:15:00Z',
          resolvedAt: null,
        },
      ],
    });
    fixture.detectChanges();

    expect(component['canComplete']()).toBe(false);
  });

  it('should surface domain error key when startTour fails with 422 INSUFFICIENT_CHECK_INS', () => {
    component['liveExecution'].set({ ...sampleLive, status: 'SCHEDULED' });
    mockApi.startTourExecution.mockReturnValue(
      throwError(() => ({
        status: 422,
        error: { errorCode: 'INSUFFICIENT_CHECK_INS' },
      })),
    );

    component['startTour']();
    fixture.detectChanges();

    expect(component['errorKey']()).toBe('tourExecution.errors.INSUFFICIENT_CHECK_INS');
  });
});
