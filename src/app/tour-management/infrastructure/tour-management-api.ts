import {inject, Service} from '@angular/core';
import {BaseApi} from '../../shared/infrastructure/base-api';
import {HttpClient} from '@angular/common/http';
import {ToursApiEndpoint} from './tours-api-endpoint';
import {Observable, tap} from 'rxjs';
import {Tour} from '../domain/model/tour.entity';
import {TourScheduleApiEndpoint} from './tour-schedule-api-endpoint';
import {TourSchedule} from '../domain/model/tour-schedule.entity';
import {Checkpoint} from '../domain/model/checkpoint.entity';
import {CheckpointsApiEndpoint} from './checkpoints-api-endpoint';
import { Participant } from '../domain/model/participant.entity';

@Service()
export class TourManagementApi extends BaseApi {
  #http: HttpClient = inject(HttpClient);
  #toursEndpoint: ToursApiEndpoint = new ToursApiEndpoint(this.#http);
  #tourSchedulesEndpoint: TourScheduleApiEndpoint = new TourScheduleApiEndpoint(this.#http);
  #checkpointsEndpoint: CheckpointsApiEndpoint = new CheckpointsApiEndpoint(this.#http);

  getTours = (): Observable<Tour[]> => this.#toursEndpoint.getAll();

  getTour = (id: number): Observable<Tour> => this.#toursEndpoint.getById(id);

  createTour = (tour: Tour): Observable<Tour> => this.#toursEndpoint.create(tour);

  updateTour = (tour: Tour): Observable<Tour> => this.#toursEndpoint.update(tour, tour.id);

  changeTourStatus = (tourId: number, status: string): Observable<Tour> =>
    this.#toursEndpoint.changeStatus(tourId, status);

  addCheckpoint = (tourId: number, checkpoint: Checkpoint): Observable<Tour> =>
    this.#toursEndpoint.addCheckpoint(tourId, checkpoint)

  deleteCheckpoint = (tourId: number, checkpointId: number): Observable<number> =>
    this.#toursEndpoint.deleteCheckpoint(tourId, checkpointId)

  deleteTour = (id: number): Observable<void> => this.#toursEndpoint.delete(id);

  getTourSchedules = (): Observable<TourSchedule[]> => this.#tourSchedulesEndpoint.getAll();

  getTourSchedule = (id: number): Observable<TourSchedule> =>
    this.#tourSchedulesEndpoint.getById(id);

  createTourSchedule = (tourSchedule: TourSchedule): Observable<TourSchedule> =>
    this.#tourSchedulesEndpoint.create(tourSchedule);

  updateTourSchedule = (tourSchedule: TourSchedule): Observable<TourSchedule> =>
    this.#tourSchedulesEndpoint.update(tourSchedule, tourSchedule.id);

  changeTourScheduleStatus = (tourScheduleId: number, status: string): Observable<TourSchedule> =>
    this.#tourSchedulesEndpoint.changeStatus(tourScheduleId, status)

  deleteTourSchedule = (id: number): Observable<void> => this.#tourSchedulesEndpoint.delete(id);

  addParticipant = (tourScheduleId: number, participant: Participant): Observable<TourSchedule> =>
    this.#tourSchedulesEndpoint.addParticipant(tourScheduleId, participant)

  getCheckpointsForTour = (tourId: number): Observable<Checkpoint[]> =>
    this.#checkpointsEndpoint.getForTour(tourId);
}
