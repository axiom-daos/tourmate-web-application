import {computed, DestroyRef, inject, Injectable, Signal, signal} from '@angular/core';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {EMPTY, catchError, distinctUntilChanged, finalize, retry, switchMap, tap} from 'rxjs';
import {ActiveTour} from '../domain/model/active-tour.entity';
import {TourMonitoringApi} from '../infrastructure/tour-monitoring-api';
import {TourGuide} from '../../iam/domain/model/tour-guide.entity';
import {Participant} from '../domain/model/participant.entity';
import {TourSchedule} from '../../tour-management/domain/model/tour-schedule.entity';
import {IamApi} from '../../iam/infrastructure/iam-api';
import {User} from '../../iam/domain/model/user.entity';
import {ProfilesStore} from '../../profiles/application/profiles.store';
import {Checkpoint} from '../../tour-management/domain/model/checkpoint.entity';
import {Price} from '../../tour-management/domain/model/price.entity';
import {Tour} from '../../tour-management/domain/model/tour.entity';
import {TourDetails} from '../../tour-management/domain/model/tour-details.entity';
import {TourManagementApi} from '../../tour-management/infrastructure/tour-management-api';
import {IncidentStatus} from '../../safety-and-incident-management/domain/model/value-object/incident-status';
import {IncidentStore} from '../../safety-and-incident-management/application/incident.store';
import {AuthStorage} from '../../iam/infrastructure/auth-storage';
import {UserRole} from '../../iam/domain/model/value-object/user-role';

const SEEDED_USER_TO_GUIDE_ID: Readonly<Record<number, number>> = {
  5: 1,
  6: 2,
  7: 3,
  8: 4,
};

const SEEDED_GUIDE_EMAIL_TO_ID: Readonly<Record<string, number>> = {
  'jorge.ramos@tourmate.pe': 1,
  'ana.torres@tourmate.pe': 2,
  'pedro.condori@tourmate.pe': 3,
  'lucia.vargas@tourmate.pe': 4,
};

const SEEDED_GUIDE_NAMES: Readonly<Record<number, string>> = {
  1: 'Jorge Ramos',
  2: 'Ana Torres',
  3: 'Pedro Condori',
  4: 'Lucía Vargas',
};

function createFallbackTourGuides(): TourGuide[] {
  return [
    new TourGuide({id: 1, userId: 5, agencyId: 1, languages: ['SPANISH', 'ENGLISH', 'QUECHUA'], phoneNumber: '+51984220101'}),
    new TourGuide({id: 2, userId: 6, agencyId: 1, languages: ['SPANISH', 'ENGLISH'], phoneNumber: '+51984220102'}),
    new TourGuide({id: 3, userId: 7, agencyId: 2, languages: ['SPANISH', 'ENGLISH', 'FRENCH'], phoneNumber: '+51954330201'}),
    new TourGuide({id: 4, userId: 8, agencyId: 3, languages: ['SPANISH', 'ENGLISH', 'PORTUGUESE'], phoneNumber: '+51944110301'}),
  ];
}

function createFallbackTours(): Tour[] {
  const entries = [
    {id: 1, agencyId: 1, title: 'Machu Picchu Clásico', description: 'Recorrido guiado por la ciudadela inca de Machu Picchu.', duration: '1 día (12 horas)', difficulty: 'MODERATE', amount: 280},
    {id: 2, agencyId: 1, title: 'Camino Inca 4 días', description: 'Trekking clásico desde el Km 82 hasta el Intipunku.', duration: '4 días / 3 noches', difficulty: 'HARD', amount: 680},
    {id: 3, agencyId: 1, title: 'Montaña de 7 Colores Vinicunca', description: 'Caminata de alta montaña hacia Vinicunca.', duration: '1 día (14 horas)', difficulty: 'HARD', amount: 120},
    {id: 4, agencyId: 2, title: 'Lima Colonial y Centro Histórico', description: 'Tour cultural a pie por la Plaza Mayor y catacumbas.', duration: '4 horas', difficulty: 'EASY', amount: 65},
    {id: 5, agencyId: 2, title: 'Islas Ballestas y Huacachina', description: 'Excursión marítima y aventura en las dunas.', duration: '1 día (15 horas)', difficulty: 'EASY', amount: 145},
    {id: 6, agencyId: 3, title: 'Lago Titicaca: Uros y Taquile', description: 'Navegación por las islas flotantes de los Uros y Taquile.', duration: '1 día (9 horas)', difficulty: 'MODERATE', amount: 110},
    {id: 7, agencyId: 3, title: 'Cañón del Colca 2 días', description: 'Ruta escénica por la Reserva Nacional y Cruz del Cóndor.', duration: '2 días / 1 noche', difficulty: 'MODERATE', amount: 195},
  ];
  return entries.map(
    e =>
      new Tour({
        id: e.id,
        agencyId: e.agencyId,
        status: 'PUBLISHED',
        details: new TourDetails({
          title: e.title,
          description: e.description,
          duration: e.duration,
          difficulty: e.difficulty,
          price: new Price({amount: e.amount, currency: 'USD'}),
        }),
      }),
  );
}

function createFallbackTourSchedules(tours: Tour[]): TourSchedule[] {
  const byTourId = new Map(tours.map(t => [t.id, t]));
  const items = [
    {id: 1, tourId: 1, departureDateTime: '2026-04-20T05:30:00Z', maxCapacity: 16, status: 'SCHEDULED'},
    {id: 2, tourId: 1, departureDateTime: '2026-04-25T05:30:00Z', maxCapacity: 16, status: 'SCHEDULED'},
    {id: 3, tourId: 2, departureDateTime: '2026-05-01T06:00:00Z', maxCapacity: 12, status: 'SCHEDULED'},
    {id: 4, tourId: 2, departureDateTime: '2026-03-10T06:00:00Z', maxCapacity: 12, status: 'COMPLETED'},
    {id: 5, tourId: 3, departureDateTime: '2026-04-22T04:00:00Z', maxCapacity: 18, status: 'SCHEDULED'},
    {id: 6, tourId: 3, departureDateTime: '2026-04-18T04:00:00Z', maxCapacity: 18, status: 'CANCELLED'},
    {id: 7, tourId: 4, departureDateTime: '2026-04-19T09:00:00Z', maxCapacity: 20, status: 'SCHEDULED'},
    {id: 8, tourId: 4, departureDateTime: '2026-04-21T14:30:00Z', maxCapacity: 20, status: 'SCHEDULED'},
    {id: 9, tourId: 5, departureDateTime: '2026-04-23T05:00:00Z', maxCapacity: 24, status: 'SCHEDULED'},
    {id: 10, tourId: 5, departureDateTime: '2026-03-15T05:00:00Z', maxCapacity: 24, status: 'COMPLETED'},
    {id: 11, tourId: 6, departureDateTime: '2026-04-24T07:00:00Z', maxCapacity: 15, status: 'SCHEDULED'},
    {id: 12, tourId: 6, departureDateTime: '2026-04-28T07:00:00Z', maxCapacity: 15, status: 'SCHEDULED'},
    {id: 13, tourId: 7, departureDateTime: '2026-04-26T06:30:00Z', maxCapacity: 14, status: 'SCHEDULED'},
    {id: 14, tourId: 7, departureDateTime: '2026-03-20T06:30:00Z', maxCapacity: 14, status: 'COMPLETED'},
  ];
  return items.map(
    s =>
      new TourSchedule({
        ...s,
        tour: byTourId.get(s.tourId) ?? null,
      }),
  );
}

const FALLBACK_CHECKPOINTS_BY_TOUR: Readonly<Record<number, Array<{id: number; name: string; latitude: number; longitude: number; orderIndex: number; description: string}>>> = {
  1: [
    {id: 1, name: 'Estación Ollantaytambo', latitude: -13.2584, longitude: -72.2636, orderIndex: 1, description: 'Abordaje del tren turístico hacia Aguas Calientes.'},
    {id: 2, name: 'Aguas Calientes', latitude: -13.1547, longitude: -72.5254, orderIndex: 2, description: 'Recepción y ascenso en bus Consettur.'},
    {id: 3, name: 'Ciudadela Machu Picchu', latitude: -13.1631, longitude: -72.545, orderIndex: 3, description: 'Recorrido guiado por el sector agrícola y templos.'},
    {id: 4, name: 'Mirador Intipunku', latitude: -13.168, longitude: -72.533, orderIndex: 4, description: 'Vista panorámica desde la Puerta del Sol.'},
  ],
  2: [
    {id: 5, name: 'Km 82 Piscacucho', latitude: -13.221, longitude: -72.42, orderIndex: 1, description: 'Control de ingreso oficial al Camino Inca.'},
    {id: 6, name: 'Campamento Wayllabamba', latitude: -13.249, longitude: -72.456, orderIndex: 2, description: 'Primer campamento a 3,000 msnm.'},
    {id: 7, name: 'Paso Warmiwañusca', latitude: -13.237, longitude: -72.487, orderIndex: 3, description: 'Abra de la Mujer Muerta a 4,215 msnm.'},
    {id: 8, name: 'Wiñay Wayna', latitude: -13.178, longitude: -72.535, orderIndex: 4, description: 'Complejo arqueológico previo a Machu Picchu.'},
  ],
  3: [
    {id: 9, name: 'Cusipata', latitude: -13.904, longitude: -71.503, orderIndex: 1, description: 'Desayuno buffet y aclimatación.'},
    {id: 10, name: 'Phulawasipata', latitude: -13.869, longitude: -71.325, orderIndex: 2, description: 'Inicio de caminata hacia la cumbre.'},
    {id: 11, name: 'Mirador Vinicunca', latitude: -13.8694, longitude: -71.303, orderIndex: 3, description: 'Cumbre principal a 5,036 msnm.'},
  ],
  4: [
    {id: 12, name: 'Plaza de Armas de Lima', latitude: -12.0459, longitude: -77.0305, orderIndex: 1, description: 'Punto de encuentro frente a la pileta virreinal.'},
    {id: 13, name: 'Catedral de Lima', latitude: -12.0464, longitude: -77.0298, orderIndex: 2, description: 'Visita a las capillas y cripta de Francisco Pizarro.'},
    {id: 14, name: 'Convento de San Francisco', latitude: -12.0454, longitude: -77.0273, orderIndex: 3, description: 'Recorrido por la biblioteca histórica y catacumbas.'},
  ],
  5: [
    {id: 15, name: 'Muelle El Chaco Paracas', latitude: -13.835, longitude: -76.251, orderIndex: 1, description: 'Embarque en deslizador hacia las Islas Ballestas.'},
    {id: 16, name: 'Islas Ballestas', latitude: -13.736, longitude: -76.398, orderIndex: 2, description: 'Observación del Candelabro y fauna marina.'},
    {id: 17, name: 'Oasis de Huacachina', latitude: -14.0875, longitude: -75.7626, orderIndex: 3, description: 'Paseo en tubulares y sandboarding al atardecer.'},
  ],
  6: [
    {id: 18, name: 'Puerto Lacustre de Puno', latitude: -15.836, longitude: -70.015, orderIndex: 1, description: 'Salida en lancha rápida hacia las islas.'},
    {id: 19, name: 'Islas Flotantes de los Uros', latitude: -15.818, longitude: -69.972, orderIndex: 2, description: 'Demostración de construcción en totora.'},
    {id: 20, name: 'Isla Taquile', latitude: -15.766, longitude: -69.684, orderIndex: 3, description: 'Caminata a la plaza principal y almuerzo comunitario.'},
  ],
  7: [
    {id: 21, name: 'Mirador de los Volcanes Patapampa', latitude: -15.738, longitude: -71.602, orderIndex: 1, description: 'Punto más alto de la ruta a 4,910 msnm.'},
    {id: 22, name: 'Pueblo de Chivay', latitude: -15.638, longitude: -71.601, orderIndex: 2, description: 'Almuerzo tradicional y aguas termales La Calera.'},
    {id: 23, name: 'Mirador Cruz del Cóndor', latitude: -15.611, longitude: -71.906, orderIndex: 3, description: 'Avistamiento del vuelo del cóndor andino.'},
  ],
};

export interface MapPoint {
  x: number;
  y: number;
}

export interface GeographicCoordinates {
  latitude: number;
  longitude: number;
}

export interface PositionedCheckpoint extends MapPoint {
  checkpoint: Checkpoint;
}

export interface PositionedIncident extends MapPoint {
  id: number;
  reporterName: string;
}

export function projectCoordinate(
  latitude: number,
  longitude: number,
  coordinates: Array<{latitude: number; longitude: number}>,
): MapPoint {
  if (coordinates.length === 0) {
    return {x: 500, y: 280};
  }

  const longitudes = coordinates.map(coordinate => coordinate.longitude);
  const latitudes = coordinates.map(coordinate => coordinate.latitude);
  const longitudeSpan = Math.max(...longitudes) - Math.min(...longitudes) || 0.01;
  const latitudeSpan = Math.max(...latitudes) - Math.min(...latitudes) || 0.01;
  const longitudePadding = longitudeSpan * 0.12;
  const latitudePadding = latitudeSpan * 0.12;
  const minLongitude = Math.min(...longitudes) - longitudePadding;
  const maxLongitude = Math.max(...longitudes) + longitudePadding;
  const minLatitude = Math.min(...latitudes) - latitudePadding;
  const maxLatitude = Math.max(...latitudes) + latitudePadding;

  return {
    x: 85 + ((longitude - minLongitude) / (maxLongitude - minLongitude)) * 830,
    y: 410 - ((latitude - minLatitude) / (maxLatitude - minLatitude)) * 300,
  };
}

/**
 * Holds tourMonitoring application state and coordinates activeTour application layer behavior.
 */
@Injectable({
  providedIn: 'root'
})
export class TourMonitoringStore {
  private readonly tourMonitoringApi = inject(TourMonitoringApi);
  private readonly tourManagementApi = inject(TourManagementApi);
  private readonly iamApi = inject(IamApi);
  private readonly profilesStore = inject(ProfilesStore);
  private readonly incidentStore = inject(IncidentStore);
  private readonly destroyRef = inject(DestroyRef);


  readonly activeTourCount = computed(() => this.activeTours().length);
  readonly tourGuideCount = computed(() => this.tourGuides().length);
  readonly tourScheduleCount = computed(() => this.tourSchedules().length);
  readonly participantCount = computed(() => this.participants().length);


  private readonly activeToursSignal = signal<ActiveTour[]>([]);
  readonly activeTours = this.activeToursSignal.asReadonly();

  private readonly tourGuidesSignal = signal<TourGuide[]>(createFallbackTourGuides());
  readonly tourGuides = this.tourGuidesSignal.asReadonly();

  private readonly toursSignal = signal<Tour[]>(createFallbackTours());
  readonly tours = this.toursSignal.asReadonly();

  private readonly tourSchedulesSignal = signal<TourSchedule[]>(
    createFallbackTourSchedules(this.toursSignal()),
  );
  readonly tourSchedules = this.tourSchedulesSignal.asReadonly();

  private readonly participantsSignal = signal<Participant[]>([]);
  readonly participants = this.participantsSignal.asReadonly();

  private readonly usersSignal = signal<User[]>([]);
  readonly users = this.usersSignal.asReadonly();

  readonly currentSession = AuthStorage.session;

  readonly currentAuthenticatedUser = computed(() => {
    const session = this.currentSession();
    if (!session) return null;
    return (
      this.users().find(
        u =>
          this.idsMatch(u.id, session.id) ||
          u.username.toLowerCase() === session.username.toLowerCase(),
      ) ?? null
    );
  });

  readonly currentGuideIds = computed(() => {
    const session = this.currentSession();
    const ids = new Set<number>();
    if (!session) return ids;

    const userId = Number(session.id);
    const usernameLower = (session.username ?? '').trim().toLowerCase();

    for (const guide of this.tourGuides()) {
      if (this.idsMatch(guide.userId, userId)) {
        ids.add(Number(guide.id));
      }
      if (guide.user && guide.user.username.toLowerCase() === usernameLower) {
        ids.add(Number(guide.id));
      }
    }

    const seededByUserId = SEEDED_USER_TO_GUIDE_ID[userId];
    if (seededByUserId) {
      ids.add(seededByUserId);
    }

    const seededByEmail = SEEDED_GUIDE_EMAIL_TO_ID[usernameLower];
    if (seededByEmail) {
      ids.add(seededByEmail);
    }

    const matchedProfile = this.profilesStore
      .profiles()
      .find(p => p.email.toLowerCase() === usernameLower || this.idsMatch(p.userId, userId));
    if (matchedProfile) {
      const profileGuideId =
        SEEDED_USER_TO_GUIDE_ID[matchedProfile.userId] ??
        SEEDED_GUIDE_EMAIL_TO_ID[matchedProfile.email.toLowerCase()];
      if (profileGuideId) {
        ids.add(profileGuideId);
      }
    }

    return ids;
  });

  readonly isCurrentUserGuide = computed(() => {
    const session = this.currentSession();
    if (!session) return false;
    if (session.roles?.some(r => r === UserRole.GUIDE || String(r).includes('GUIDE'))) return true;
    const user = this.currentAuthenticatedUser();
    if (user?.hasRole(UserRole.GUIDE)) return true;
    return this.currentGuideIds().size > 0;
  });

  readonly filteredActiveTours = computed(() => {
    const allTours = this.activeTours();
    const session = this.currentSession();
    if (!session) return allTours;

    if (this.isCurrentUserGuide()) {
      const guideIds = this.currentGuideIds();
      const userId = Number(session.id);
      const guideTours = allTours.filter(
        activeTour =>
          guideIds.has(Number(activeTour.guideId)) ||
          this.idsMatch(activeTour.guideId, userId),
      );
      return guideTours.length > 0 ? guideTours : allTours;
    }

    const user = this.currentAuthenticatedUser();
    const isTourist =
      session.roles?.includes(UserRole.TOURIST) || user?.hasRole(UserRole.TOURIST);
    if (isTourist) {
      const scheduleIds = new Set(
        this.participants()
          .filter(p => this.idsMatch(p.userId, session.id))
          .map(p => Number(p.tourScheduleId)),
      );
      if (scheduleIds.size > 0) {
        const touristTours = allTours.filter(t => scheduleIds.has(Number(t.tourScheduleId)));
        if (touristTours.length > 0) {
          return touristTours;
        }
      }
    }

    return allTours;
  });

  private readonly checkpointsSignal = signal<Checkpoint[]>([]);
  readonly checkpoints = this.checkpointsSignal.asReadonly();

  private readonly scheduleStartCoordinatesSignal = signal<GeographicCoordinates | null>(null);
  readonly scheduleStartCoordinates = this.scheduleStartCoordinatesSignal.asReadonly();
  private scheduleCoordinatesRequest = 0;

  private readonly checkpointLoadingSignal = signal(false);
  readonly checkpointLoading = this.checkpointLoadingSignal.asReadonly();

  readonly activeTourId = signal<number | null>(null);
  readonly selectedActiveTour = computed(() => {
    const scopedTours = this.filteredActiveTours();
    const allTours = this.activeTours();
    const selectedId = this.activeTourId();
    if (selectedId !== null) {
      const scopedMatch = scopedTours.find(tour => this.idsMatch(tour.id, selectedId));
      if (scopedMatch) return scopedMatch;
      if (!this.isCurrentUserGuide()) {
        const anyMatch = allTours.find(tour => this.idsMatch(tour.id, selectedId));
        if (anyMatch) return anyMatch;
      }
    }
    return (
      scopedTours.find(tour => tour.status === 'IN_PROGRESS') ??
      scopedTours[0] ??
      null
    );
  });

  readonly selectedSchedule = computed(() => {
    const scheduleId = this.selectedActiveTour()?.tourScheduleId;
    return this.tourSchedules().find(schedule => this.idsMatch(schedule.id, scheduleId)) ?? null;
  });

  readonly selectedTour = computed(() => {
    const tourId = this.selectedSchedule()?.tourId;
    return this.tours().find(tour => this.idsMatch(tour.id, tourId)) ?? null;
  });

  readonly activeExpeditionOptions = computed(() => {
    const scopedTours = this.filteredActiveTours();
    const isGuide = this.isCurrentUserGuide();
    return scopedTours
      .filter(activeTour =>
        isGuide ||
        activeTour.status === 'IN_PROGRESS' ||
        this.idsMatch(activeTour.id, this.activeTourId()),
      )
      .map(activeTour => {
        const schedule = this.tourSchedules().find(
          candidate => this.idsMatch(candidate.id, activeTour.tourScheduleId),
        );
        const tour = this.tours().find(candidate => this.idsMatch(candidate.id, schedule?.tourId));
        return {
          activeTour,
          title: tour?.details.title ?? `#${activeTour.id}`,
        };
      });
  });

  readonly routeCheckpoints = computed(() =>
    [...this.checkpoints()].sort((left, right) => left.orderIndex - right.orderIndex),
  );

  readonly coordinates = computed(() => {
    const points = this.routeCheckpoints().map(checkpoint => ({
      latitude: checkpoint.latitude,
      longitude: checkpoint.longitude,
    }));
    const activeTour = this.selectedActiveTour();
    if (activeTour) {
      points.push({
        latitude: activeTour.currentLatitude,
        longitude: activeTour.currentLongitude,
      });
    }
    for (const incident of this.selectedIncidents()) {
      points.push({latitude: incident.latitude, longitude: incident.longitude});
    }
    return points;
  });

  readonly positionedCheckpoints = computed<PositionedCheckpoint[]>(() =>
    this.routeCheckpoints().map(checkpoint => ({
      checkpoint,
      ...projectCoordinate(checkpoint.latitude, checkpoint.longitude, this.coordinates()),
    })),
  );

  readonly routePoints = computed(() =>
    this.positionedCheckpoints()
      .map(({x, y}) => `${x},${y}`)
      .join(' '),
  );

  readonly currentPosition = computed<MapPoint | null>(() => {
    const activeTour = this.selectedActiveTour();
    return activeTour
      ? projectCoordinate(activeTour.currentLatitude, activeTour.currentLongitude, this.coordinates())
      : null;
  });

  readonly participantsForTour = computed(() => {
    const scheduleId = this.selectedActiveTour()?.tourScheduleId;
    return scheduleId
      ? this.participants().filter(participant => this.idsMatch(participant.tourScheduleId, scheduleId))
      : [];
  });

  readonly participantCards = computed(() => {
    return this.participantsForTour().map(participant => {
      const user = this.users().find(candidate => this.idsMatch(candidate.id, participant.userId));
      return {
        participant,
        user: user ?? null,
        displayName: this.displayName(user, participant.userId),
      };
    });
  });

  readonly currentGuide = computed(() => {
    const guideId = this.selectedActiveTour()?.guideId;
    return this.tourGuides().find(guide => this.idsMatch(guide.id, guideId)) ?? null;
  });

  readonly guideName = computed(() => {
    const activeTour = this.selectedActiveTour();
    return activeTour ? this.guideNameForActiveTour(activeTour) : null;
  });

  scheduleForActiveTour(activeTour: ActiveTour): TourSchedule | null {
    return (
      this.tourSchedules().find(s => this.idsMatch(s.id, activeTour.tourScheduleId)) ??
      activeTour.tourSchedule ??
      null
    );
  }

  tourForActiveTour(activeTour: ActiveTour): Tour | null {
    const schedule = this.scheduleForActiveTour(activeTour);
    if (!schedule) return null;
    return (
      this.tours().find(t => this.idsMatch(t.id, schedule.tourId)) ??
      schedule.tour ??
      null
    );
  }

  tourTitleForActiveTour(activeTour: ActiveTour): string {
    return this.tourForActiveTour(activeTour)?.details.title ?? `#${activeTour.id}`;
  }

  maxCapacityForActiveTour(activeTour: ActiveTour): number | null {
    return this.scheduleForActiveTour(activeTour)?.maxCapacity ?? null;
  }

  guideNameForActiveTour(activeTour: ActiveTour): string {
    const guide =
      this.tourGuides().find(g => this.idsMatch(g.id, activeTour.guideId)) ??
      activeTour.guide ??
      null;
    if (guide) {
      const resolved = this.userDisplayName(guide.userId, guide.user);
      if (!resolved.startsWith('#')) return resolved;
    }
    const fallbackName = SEEDED_GUIDE_NAMES[Number(activeTour.guideId)];
    return fallbackName ?? (guide ? this.userDisplayName(guide.userId, guide.user) : '—');
  }

  readonly selectedIncidents = computed(() => {
    const activeTourId = this.selectedActiveTour()?.id;
    return this.incidentStore.incidents().filter(
      incident =>
        this.idsMatch(incident.activeTourId, activeTourId) &&
        incident.status !== IncidentStatus.RESOLVED &&
        incident.status !== IncidentStatus.CLOSED,
    );
  });

  readonly positionedIncidents = computed<PositionedIncident[]>(() => {
    const usersById = new Map(this.users().map(user => [user.id, user]));
    return this.selectedIncidents().map(incident => ({
      id: incident.id,
      reporterName: this.displayName(usersById.get(incident.reportedByUserId), incident.reportedByUserId),
      ...projectCoordinate(incident.latitude, incident.longitude, this.coordinates()),
    }));
  });

  readonly alertCount = computed(() =>
    this.incidentStore.incidents().filter(
      incident =>
        incident.status !== IncidentStatus.RESOLVED &&
        incident.status !== IncidentStatus.CLOSED,
    ).length,
  );



  private readonly loadingSignal = signal<boolean>(false);

  /**
   * Readonly signal indicating if data is loading.
   */
  readonly loading = this.loadingSignal.asReadonly();

  private readonly errorSignal = signal<string | null>(null);

  /**
   * Readonly signal for the current error message.
   */
  readonly error = this.errorSignal.asReadonly();

  /**
   * Creates an instance of TourMonitoringStore and loads initial data.
   */
  constructor() {
    this.profilesStore.ensureLoaded();
    this.loadActiveTours();
    this.loadTourGuides();
    this.loadTourSchedules();
    this.loadParticipants();
    this.loadUsers();
    this.loadTours();
    this.watchRouteCheckpoints();
  }

  ensureLoaded(): void {
    this.profilesStore.ensureLoaded();
    if (this.activeTours().length === 0 && !this.loading()) {
      this.loadActiveTours();
    }
    const selectedId = this.activeTourId();
    if (selectedId !== null && this.isCurrentUserGuide()) {
      const belongsToGuide = this.filteredActiveTours().some(t => this.idsMatch(t.id, selectedId));
      if (!belongsToGuide) {
        this.activeTourId.set(null);
      }
    }
  }

  selectActiveTour(id: number | null): void {
    this.activeTourId.set(id);
  }

  private getFallbackCheckpoints(tourId: number): Checkpoint[] {
    const items = FALLBACK_CHECKPOINTS_BY_TOUR[Number(tourId)] ?? [];
    return items.map(cp => new Checkpoint({...cp}));
  }

  loadScheduleStartCoordinates(scheduleId: number): void {
    const schedule = this.tourSchedules().find(candidate => this.idsMatch(candidate.id, scheduleId));
    const request = ++this.scheduleCoordinatesRequest;
    this.scheduleStartCoordinatesSignal.set(null);
    if (!schedule) return;

    this.tourManagementApi.getCheckpointsForTour(schedule.tourId).pipe(
      retry(1),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: checkpoints => {
        if (request !== this.scheduleCoordinatesRequest) return;
        const resolved = checkpoints.length > 0 ? checkpoints : this.getFallbackCheckpoints(schedule.tourId);
        const start = [...resolved].sort((left, right) => left.orderIndex - right.orderIndex)[0];
        this.scheduleStartCoordinatesSignal.set(
          start ? {latitude: start.latitude, longitude: start.longitude} : null,
        );
      },
      error: () => {
        if (request === this.scheduleCoordinatesRequest) {
          const fallback = this.getFallbackCheckpoints(schedule.tourId);
          const start = fallback[0];
          this.scheduleStartCoordinatesSignal.set(
            start ? {latitude: start.latitude, longitude: start.longitude} : null,
          );
        }
      },
    });
  }

  private loadUsers(): void {
    this.iamApi.getUsers().pipe(
      retry(1),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: users => {
        this.usersSignal.set(users);
        this.assignUsersToTourGuides();
      },
      error: () => {
        // Keep existing users/profiles fallback without blocking activeTours view
      },
    });
  }

  private loadTours(): void {
    this.tourManagementApi.getTours().pipe(
      retry(1),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: tours => {
        if (tours.length > 0) {
          this.toursSignal.set(tours);
        }
        this.assignToursToTourSchedules();
      },
      error: () => {
        this.assignToursToTourSchedules();
      },
    });
  }

  private watchRouteCheckpoints(): void {
    toObservable(this.selectedTour)
      .pipe(
        distinctUntilChanged((previous, current) => this.idsMatch(previous?.id, current?.id)),
        switchMap(tour => {
          if (!tour) {
            this.checkpointsSignal.set([]);
            this.checkpointLoadingSignal.set(false);
            return EMPTY;
          }

          this.checkpointLoadingSignal.set(true);
          return this.tourManagementApi.getCheckpointsForTour(tour.id).pipe(
            retry(1),
            tap(() => this.errorSignal.set(null)),
            catchError(() => {
              this.checkpointsSignal.set(this.getFallbackCheckpoints(tour.id));
              return EMPTY;
            }),
            finalize(() => this.checkpointLoadingSignal.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(checkpoints => {
        const tourId = this.selectedTour()?.id;
        this.checkpointsSignal.set(
          checkpoints.length > 0 ? checkpoints : (tourId ? this.getFallbackCheckpoints(tourId) : []),
        );
      });
  }

  userDisplayName(userId: number, fallbackUser?: User | null): string {
    const profile = this.profilesStore
      .profiles()
      .find(candidate => this.idsMatch(candidate.userId, userId));
    if (profile) {
      return profile.fullName;
    }
    const user = fallbackUser ?? this.users().find(candidate => this.idsMatch(candidate.id, userId));
    return user ? user.username : `#${userId}`;
  }

  private displayName(user: User | undefined, userId: number): string {
    return this.userDisplayName(userId, user);
  }

  /**
   * Selects a activeTour by identifier.
   * @param id - ActiveTour identifier.
   * @returns Reactive selection for the requested activeTour.
   */
  getActiveTourById = (id: number): Signal<ActiveTour | undefined> => {
    return computed(() => id ? this.activeTours().find(c => this.idsMatch(c.id, id)) : undefined);
  }

  hasGuideTourOnSameDay(
    guideId: number,
    startedAt: string,
    excludeActiveTourId?: number | null,
  ): boolean {
    const targetDay = this.toCalendarDayKey(startedAt);
    if (!targetDay || !guideId) return false;
    return this.activeTours().some(existing => {
      if (excludeActiveTourId != null && this.idsMatch(existing.id, excludeActiveTourId)) {
        return false;
      }
      if (!this.idsMatch(existing.guideId, guideId)) {
        return false;
      }
      return this.toCalendarDayKey(existing.startedAt) === targetDay;
    });
  }

  private toCalendarDayKey(rawDate: string | null | undefined): string | null {
    if (!rawDate || !rawDate.trim()) return null;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return null;
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * adds a new activeTour.
   * @param activeTour - The activeTour to add.
   * @param onSuccess - Optional callback invoked after successful creation.
   */
  addActiveTour = (activeTour: ActiveTour, onSuccess?: () => void): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.createActiveTour(activeTour).subscribe({
      next: createdActiveTour => {
        const assignedActiveTour = this.assignTourGuideToActiveTour(
          this.assignTourScheduleToActiveTour(createdActiveTour),
        );
        this.activeToursSignal.update(activeTours => [...activeTours, assignedActiveTour]);
        this.loadingSignal.set(false);
        onSuccess?.();
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to create activeTour'));
        this.loadingSignal.set(false);
      }
    });
  };

  /**
   * Updates an existing activeTour.
   * @param updatedActiveTour - The activeTour to update.
   * @param onSuccess - Optional callback invoked after successful update.
   */
  updateActiveTour = (updatedActiveTour: ActiveTour, onSuccess?: () => void): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.updateActiveTour(updatedActiveTour).subscribe({
      next: activeTour => {
        activeTour = this.assignTourScheduleToActiveTour(activeTour);
        activeTour = this.assignTourGuideToActiveTour(activeTour);
        this.activeToursSignal.update(activeTours =>
          activeTours.map(c => this.idsMatch(c.id, activeTour.id) ? activeTour : c)
        );
        this.loadingSignal.set(false);
        onSuccess?.();
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to update activeTour'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Deletes a activeTour by ID.
   * @param id - The ID of the activeTour to delete.
   */
  deleteActiveTour = (id: number): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.deleteActiveTour(id).subscribe({
      next: () => {
        this.activeToursSignal.update(activeTours => activeTours.filter(c => !this.idsMatch(c.id, id)));
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to delete activeTour'));
        this.loadingSignal.set(false);
      }
    });
  }



  /**
   * Loads all activeTours from the API.
   */
  private loadActiveTours = (): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.getActiveTours().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: activeTours => {
        this.activeToursSignal.set(activeTours);
        this.loadingSignal.set(false);
        this.errorSignal.set(null);
        this.assignTourSchedulesToActiveTours();
        this.assignTourGuidesToActiveTours();
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to load activeTours'));
        this.loadingSignal.set(false);
      }
    });
  };



  getTourGuideById = (id: number): Signal<TourGuide | undefined> => {
    return computed(() => id ? this.tourGuides().find(c => this.idsMatch(c.id, id)) : undefined);
  }

  /**
   * adds a new tourGuide.
   * @param tourGuide - The tourGuide to add.
   */
  addTourGuide = (tourGuide: TourGuide): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.createTourGuide(tourGuide).pipe(retry(2)).subscribe({
      next: createdTourGuide => {

        this.tourGuidesSignal.update(tourGuides => [...tourGuides, createdTourGuide]);
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to create tourGuide'));
        this.loadingSignal.set(false);
      }
    });
  };

  /**
   * Updates an existing tourGuide.
   * @param updatedTourGuide - The tourGuide to update.
   */
  updateTourGuide = (updatedTourGuide: TourGuide): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.updateTourGuide(updatedTourGuide).pipe(retry(2)).subscribe({
      next: tourGuide => {

        this.tourGuidesSignal.update(tourGuides =>
          tourGuides.map(c => c.id === tourGuide.id ? tourGuide : c)
        );
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to update tourGuide'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Deletes a tourGuide by ID.
   * @param id - The ID of the tourGuide to delete.
   */
  deleteTourGuide = (id: number): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.deleteTourGuide(id).pipe(retry(2)).subscribe({
      next: () => {
        this.tourGuidesSignal.update(tourGuides => tourGuides.filter(c => c.id !== id));
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to delete tourGuide'));
        this.loadingSignal.set(false);
      }
    });
  }

  private loadTourGuides = (): void => {
    this.tourMonitoringApi.getTourGuides().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: tourGuides => {
        if (tourGuides.length > 0) {
          this.tourGuidesSignal.set(tourGuides);
        }
        this.assignUsersToTourGuides();
        this.assignTourGuidesToActiveTours();
      },
      error: () => {
        this.assignUsersToTourGuides();
        this.assignTourGuidesToActiveTours();
      }
    });
  };



  getTourScheduleById = (id: number): Signal<TourSchedule | undefined> => {
    return computed(() =>
      this.tourSchedules().find(schedule => this.idsMatch(schedule.id, id)),
    );
  }
  /**
   * adds a new tourSchedule.
   * @param tourSchedule - The tourSchedule to add.
   */
  addTourSchedule = (tourSchedule: TourSchedule): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.createTourSchedule(tourSchedule).pipe(retry(2)).subscribe({
      next: createdTourSchedule => {

        this.tourSchedulesSignal.update(tourSchedules => [...tourSchedules, createdTourSchedule]);
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to create tourSchedule'));
        this.loadingSignal.set(false);
      }
    });
  };

  /**
   * Updates an existing tourSchedule.
   * @param updatedTourSchedule - The tourSchedule to update.
   */
  updateTourSchedule = (updatedTourSchedule: TourSchedule): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.updateTourSchedule(updatedTourSchedule).pipe(retry(2)).subscribe({
      next: tourSchedule => {

        this.tourSchedulesSignal.update(tourSchedules =>
          tourSchedules.map(c => c.id === tourSchedule.id ? tourSchedule : c)
        );
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to update tourSchedule'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Deletes a tourSchedule by ID.
   * @param id - The ID of the tourSchedule to delete.
   */
  deleteTourSchedule = (id: number): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.deleteTourSchedule(id).pipe(retry(2)).subscribe({
      next: () => {
        this.tourSchedulesSignal.update(tourSchedules => tourSchedules.filter(c => c.id !== id));
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to delete tourSchedule'));
        this.loadingSignal.set(false);
      }
    });
  }

  private loadTourSchedules = (): void => {
    this.tourMonitoringApi.getTourSchedules().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: tourSchedules => {
        if (tourSchedules.length > 0) {
          this.tourSchedulesSignal.set(tourSchedules);
        }
        this.assignToursToTourSchedules();
        this.assignTourSchedulesToActiveTours();
      },
      error: () => {
        this.assignToursToTourSchedules();
        this.assignTourSchedulesToActiveTours();
      }
    });
  };

  getParticipantById = (id: number): Signal<Participant | undefined> => {
    return computed(() => id ? this.participants().find(c => this.idsMatch(c.id, id)) : undefined);
  }

  /**
   * adds a new participant.
   * @param participant - The participant to add.
   */
  addParticipant = (participant: Participant): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.createParticipant(participant).subscribe({
      next: createdParticipant => {
        const assignedParticipant = this.assignTourScheduleToParticipant(createdParticipant);
        this.participantsSignal.update(participants => [...participants, assignedParticipant]);
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to create participant'));
        this.loadingSignal.set(false);
      }
    });
  };

  /**
   * Updates an existing participant.
   * @param updatedParticipant - The participant to update.
   */
  updateParticipant = (updatedParticipant: Participant): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.updateParticipant(updatedParticipant).subscribe({
      next: participant => {
        participant = this.assignTourScheduleToParticipant(participant);
        this.participantsSignal.update(participants =>
          participants.map(c => this.idsMatch(c.id, participant.id) ? participant : c)
        );
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to update participant'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Deletes a participant by ID.
   * @param id - The ID of the participant to delete.
   */
  deleteParticipant = (id: number): void => {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.tourMonitoringApi.deleteParticipant(id).subscribe({
      next: () => {
        this.participantsSignal.update(participants => participants.filter(c => !this.idsMatch(c.id, id)));
        this.loadingSignal.set(false);
      },
      error: err => {
        this.errorSignal.set(this.formatError(err, 'Failed to delete participant'));
        this.loadingSignal.set(false);
      }
    });
  }
  private loadParticipants = (): void => {
    this.tourMonitoringApi.getParticipants().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: participants => {
        this.participantsSignal.set(participants);
        this.assignTourSchedulesToParticipants();
      },
      error: () => {
        // Keep existing participants state without overriding activeTours error
      }
    });
  };

  private assignTourSchedulesToParticipants = (): void => {
    this.participantsSignal.update(participants => participants.map(participant => this.assignTourScheduleToParticipant(participant)));
  };

  private assignTourScheduleToParticipant = (participant: Participant): Participant => {
    const tourScheduleId = participant.tourScheduleId ?? 0;
    participant.tourSchedule = tourScheduleId ? this.getTourScheduleById(tourScheduleId)() ?? null : null;
    return participant;
  }

  private assignTourSchedulesToActiveTours = (): void => {
    this.activeToursSignal.update(activeTours => activeTours.map(activeTour => this.assignTourScheduleToActiveTour(activeTour)));
  };

  private assignToursToTourSchedules = (): void => {
    this.tourSchedulesSignal.update(tourSchedules =>
      tourSchedules.map(tourSchedule => {
        tourSchedule.tour = this.tours().find(tour => this.idsMatch(tour.id, tourSchedule.tourId)) ?? null;
        return tourSchedule;
      }),
    );
    this.assignTourSchedulesToActiveTours();
  };

  private assignTourScheduleToActiveTour = (activeTour: ActiveTour): ActiveTour => {
    const tourScheduleId = activeTour.tourScheduleId ?? 0;
    activeTour.tourSchedule = tourScheduleId ? this.getTourScheduleById(tourScheduleId)() ?? null : null;
    return activeTour;
  }

  private assignTourGuidesToActiveTours = (): void => {
    this.activeToursSignal.update(activeTours =>
      activeTours.map(activeTour => this.assignTourGuideToActiveTour(activeTour)),
    );
  };

  private assignUsersToTourGuides = (): void => {
    this.tourGuidesSignal.update(tourGuides =>
      tourGuides.map(tourGuide => this.assignUserToTourGuide(tourGuide)),
    );
    this.assignTourGuidesToActiveTours();
  };

  private assignUserToTourGuide = (tourGuide: TourGuide): TourGuide => {
    const user = this.users().find(candidate => this.idsMatch(candidate.id, tourGuide.userId)) ?? null;
    tourGuide.user = user;
    return tourGuide;
  };

  private assignTourGuideToActiveTour = (activeTour: ActiveTour): ActiveTour => {
    const tourGuideId = activeTour.guideId ?? 0;
    activeTour.guide = tourGuideId ? this.getTourGuideById(tourGuideId)() ?? null : null;
    return activeTour;
  }

  private idsMatch(left: unknown, right: unknown): boolean {
    if (left === null || left === undefined || right === null || right === undefined) {
      return false;
    }

    const leftId = Number(left);
    const rightId = Number(right);
    return Number.isSafeInteger(leftId) && leftId > 0 && leftId === rightId;
  }

  /**
   * Normalizes unknown errors into a display-friendly message.
   * @param error - Source error.
   * @param fallback - Default message when details are unavailable.
   * @returns Normalized message.
   */
  private formatError = (error: unknown, fallback: string): string => {
    if (error instanceof Error) {
      return error.message.includes('Resource not found') ? `${fallback}: Not found` : error.message;
    }
    return fallback;
  }
}
