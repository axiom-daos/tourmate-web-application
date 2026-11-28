import {inject, Injectable} from '@angular/core';
import {BaseApi} from '../../shared/infrastructure/base-api';
import {ActiveTour} from '../domain/model/active-tour.entity';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {ActiveToursApiEndpoint} from './active-tours-api-endpoint';
import {TourGuide} from '../../iam/domain/model/tour-guide.entity';
import {IamApi} from '../../iam/infrastructure/iam-api';
import {ParticipantsApiEndpoint} from './participants-api-endpoint';
import {Participant} from '../domain/model/participant.entity';
import {TourSchedule} from '../../tour-management/domain/model/tour-schedule.entity';
import {TourScheduleApiEndpoint} from '../../tour-management/infrastructure/tour-schedule-api-endpoint';
import {ActorOverrideHeaders, TourExecutionsApiEndpoint} from './tour-executions-api-endpoint';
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

/**
 * Infrastructure facade for active tours and real-time TourExecution operations.
 */
@Injectable({providedIn: 'root'})
export class TourMonitoringApi extends BaseApi {
  private readonly http = inject(HttpClient);
  private readonly activeToursEndpoint = new ActiveToursApiEndpoint(this.http);
  private readonly tourExecutionsEndpoint = new TourExecutionsApiEndpoint(this.http);
  private readonly iamApi = inject(IamApi);
  private readonly tourSchedulesEndpoint = new TourScheduleApiEndpoint(this.http);
  private readonly participantsEndpoint = new ParticipantsApiEndpoint(this.http);

  createTourExecution = (
    payload: CreateTourExecutionRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.createExecution(payload, actor);

  checkInParticipant = (
    executionId: number,
    participantId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<ParticipantStatusItemView> =>
    this.tourExecutionsEndpoint.checkInParticipant(executionId, participantId, actor);

  startTourExecution = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.startExecution(executionId, actor);

  reachCheckpoint = (
    executionId: number,
    checkpointId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<CheckpointView> =>
    this.tourExecutionsEndpoint.reachCheckpoint(executionId, checkpointId, actor);

  reportExecutionIncident = (
    executionId: number,
    payload: ReportExecutionIncidentRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionIncidentView> =>
    this.tourExecutionsEndpoint.reportIncident(executionId, payload, actor);

  resolveExecutionIncident = (
    executionId: number,
    incidentId: number,
    payload: ResolveExecutionIncidentRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionIncidentView> =>
    this.tourExecutionsEndpoint.resolveIncident(executionId, incidentId, payload, actor);

  triggerExecutionSos = (
    executionId: number,
    payload?: TriggerSosRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<ExecutionAlertView> =>
    this.tourExecutionsEndpoint.triggerSos(executionId, payload, actor);

  pauseTourExecution = (
    executionId: number,
    payload: ReasonRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.pauseExecution(executionId, payload, actor);

  resumeTourExecution = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.resumeExecution(executionId, actor);

  completeTourExecution = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.completeExecution(executionId, actor);

  abortTourExecution = (
    executionId: number,
    payload: ReasonRequest,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionStateResponse> =>
    this.tourExecutionsEndpoint.abortExecution(executionId, payload, actor);

  getActiveTourExecutions = (
    filter?: ActiveExecutionsFilter,
    actor?: ActorOverrideHeaders,
  ): Observable<PagedActiveExecutionsResponse> =>
    this.tourExecutionsEndpoint.getActiveExecutions(filter, actor);

  getTourExecutionLiveState = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionLiveView> =>
    this.tourExecutionsEndpoint.getLiveState(executionId, actor);

  getTourExecutionTimeline = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TimelineItemView[]> =>
    this.tourExecutionsEndpoint.getTimeline(executionId, actor);

  getTourExecutionParticipantsStatus = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<ParticipantsStatusView> =>
    this.tourExecutionsEndpoint.getParticipantsStatus(executionId, actor);

  getTourExecutionSummary = (
    executionId: number,
    actor?: ActorOverrideHeaders,
  ): Observable<TourExecutionSummaryView> =>
    this.tourExecutionsEndpoint.getSummary(executionId, actor);

  getGuideCurrentTour = (actor?: ActorOverrideHeaders): Observable<TourExecutionLiveView> =>
    this.tourExecutionsEndpoint.getGuideCurrentTour(actor);

  getTouristTourProgress = (actor?: ActorOverrideHeaders): Observable<TourExecutionLiveView> =>
    this.tourExecutionsEndpoint.getTouristTourProgress(actor);

  /**
   * Retrieves all active tours.
   * @returns Stream with the active tour collection.
   */
  getActiveTours = (): Observable<ActiveTour[]> =>
    this.activeToursEndpoint.getAll();

  /**
   * Retrieves a single active tour by ID.
   * @param id - The ID of the active tour.
   * @returns An Observable of the ActiveTour object.
   */
  getActiveTour = (id: number): Observable<ActiveTour> =>
    this.activeToursEndpoint.getById(id);

  /**
   * Creates a new active tour.
   * @param activeTour - The active tour to create.
   * @returns An Observable of the created ActiveTour object.
   */
  createActiveTour = (activeTour: ActiveTour): Observable<ActiveTour> =>
    this.activeToursEndpoint.create(activeTour);

  /**
   * Updates an existing active tour.
   * @param activeTour - The active tour to update.
   * @returns An Observable of the updated ActiveTour object.
   */
  updateActiveTour = (activeTour: ActiveTour): Observable<ActiveTour> =>
    this.activeToursEndpoint.update(activeTour, activeTour.id);

  /**
   * Deletes an active tour by ID.
   * @param id - The ID of the active tour to delete.
   * @returns An Observable of void.
   */
  deleteActiveTour = (id: number): Observable<void> =>
    this.activeToursEndpoint.delete(id);





  /**
   * Retrieves all tourGuides.
   * @returns Stream with the tourGuide collection.
   */
  getTourGuides = (): Observable<TourGuide[]> =>
    this.iamApi.getTourGuides();

  /**
   * Retrieves a single tourGuide by ID.
   * @param id - The ID of the tourGuide.
   * @returns An Observable of the TourGuide object.
   */
  getTourGuide = (id: number): Observable<TourGuide> =>
    this.iamApi.getTourGuide(id);

  /**
   * Creates a new tourGuide.
   * @param tourGuide - The tourGuide to create.
   * @returns An Observable of the created TourGuide object.
   */
  createTourGuide = (tourGuide: TourGuide): Observable<TourGuide> =>
    this.iamApi.createTourGuide(tourGuide);

  /**
   * Updates an existing tourGuide.
   * @param tourGuide - The tourGuide to update.
   * @returns An Observable of the updated TourGuide object.
   */
  updateTourGuide = (tourGuide: TourGuide): Observable<TourGuide> =>
    this.iamApi.updateTourGuide(tourGuide);

  /**
   * Deletes a tourGuide by ID.
   * @param id - The ID of the tourGuide to delete.
   * @returns An Observable of void.
   */
  deleteTourGuide = (id: number): Observable<void> =>
    this.iamApi.deleteTourGuide(id);



  /**
   * Retrieves all tourSchedules.
   * @returns Stream with the tourSchedule collection.
   */
  getTourSchedules = (): Observable<TourSchedule[]> =>
    this.tourSchedulesEndpoint.getAll();

  /**
   * Retrieves a single tourSchedule by ID.
   * @param id - The ID of the tourSchedule.
   * @returns An Observable of the TourSchedule object.
   */
  getTourSchedule = (id: number): Observable<TourSchedule> =>
    this.tourSchedulesEndpoint.getById(id);

  /**
   * Creates a new tourSchedule.
   * @param tourSchedule - The tourSchedule to create.
   * @returns An Observable of the created TourSchedule object.
   */
  createTourSchedule = (tourSchedule: TourSchedule): Observable<TourSchedule> =>
    this.tourSchedulesEndpoint.create(tourSchedule);

  /**
   * Updates an existing tourSchedule.
   * @param tourSchedule - The tourSchedule to update.
   * @returns An Observable of the updated TourSchedule object.
   */
  updateTourSchedule = (tourSchedule: TourSchedule): Observable<TourSchedule> =>
    this.tourSchedulesEndpoint.update(tourSchedule, tourSchedule.id);

  /**
   * Deletes a tourSchedule by ID.
   * @param id - The ID of the tourSchedule to delete.
   * @returns An Observable of void.
   */
  deleteTourSchedule = (id: number): Observable<void> =>
    this.tourSchedulesEndpoint.delete(id);

  /**
   * Retrieves all participants.
   * @returns Stream with the participant collection.
   */
  getParticipants = (): Observable<Participant[]> =>
    this.participantsEndpoint.getAll();

  /**
   * Retrieves a single participant by ID.
   * @param id - The ID of the participant.
   * @returns An Observable of the Participant object.
   */
  getParticipant = (id: number): Observable<Participant> =>
    this.participantsEndpoint.getById(id);

  /**
   * Creates a new participant.
   * @param participant - The participant to create.
   * @returns An Observable of the created Participant object.
   */
  createParticipant = (participant: Participant): Observable<Participant> =>
    this.participantsEndpoint.create(participant);

  /**
   * Updates an existing participant.
   * @param participant - The participant to update.
   * @returns An Observable of the updated Participant object.
   */
  updateParticipant = (participant: Participant): Observable<Participant> =>
    this.participantsEndpoint.update(participant, participant.id);

  /**
   * Deletes a participant by ID.
   * @param id - The ID of the participant to delete.
   * @returns An Observable of void.
   */
  deleteParticipant = (id: number): Observable<void> =>
    this.participantsEndpoint.delete(id);
}
