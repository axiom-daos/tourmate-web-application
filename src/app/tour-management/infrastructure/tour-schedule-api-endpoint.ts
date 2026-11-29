import {BaseApiEndpoint} from '../../shared/infrastructure/base-api-endpoint';
import {TourSchedule} from '../domain/model/tour-schedule.entity';
import {TourScheduleResource, TourSchedulesResponse} from './tour-schedule-response';
import {TourScheduleAssembler} from './tour-schedule-assembler';
import {HttpClient, HttpErrorResponse} from "@angular/common/http";
import { map, Observable, throwError } from 'rxjs';
import {environment} from '../../../environments/environment';
import { resource } from '@angular/core';


export class TourScheduleApiEndpoint extends BaseApiEndpoint<TourSchedule, TourScheduleResource, TourSchedulesResponse, TourScheduleAssembler> {

    constructor(http: HttpClient) {
      super(http,environment.tourSchedulesApiBaseUrl + environment.tourmateProviderTourSchedulesEndpointPath, new TourScheduleAssembler());
    }

    changeStatus(tourScheduleId: number, status: string): Observable<TourSchedule> {
      switch (status) {
        case 'OPENED': {
          return this.http
            .post<TourScheduleResource>(
              environment.tourSchedulesApiBaseUrl +
                environment.tourmateProviderTourSchedulesEndpointPath +
                `/${tourScheduleId}/open`,
              null,
            )
            .pipe(map((resource) => this.assembler.toEntityFromResource(resource)));
        }
        case 'CLOSED': {
          return this.http
            .post<TourScheduleResource>(
              environment.tourSchedulesApiBaseUrl +
                environment.tourmateProviderTourSchedulesEndpointPath +
                `/${tourScheduleId}/close`,
              null,
            )
            .pipe(map((resource) => this.assembler.toEntityFromResource(resource)));
        }
        default:
          return throwError(() => new Error(`Unsupported status: ${status}`));
      }
    }

}
