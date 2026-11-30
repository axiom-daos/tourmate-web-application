import {BaseApiEndpoint} from '../../shared/infrastructure/base-api-endpoint';
import {Tour} from '../domain/model/tour.entity';
import {TourResource, ToursResponse} from './tour-response';
import {TourAssembler} from './tour-assembler';
import {HttpClient} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import { map, Observable, throwError } from 'rxjs';
import { Checkpoint } from '../domain/model/checkpoint.entity';
import { CheckpointResource } from './checkpoint-response';
import { CheckpointAssembler } from './checkpoint-assembler';
import { inject } from '@angular/core';


export class ToursApiEndpoint extends BaseApiEndpoint<
  Tour,
  TourResource,
  ToursResponse,
  TourAssembler
> {

  private readonly checkpointAssembler = new CheckpointAssembler()

  constructor(http: HttpClient) {
    super(
      http,
      `${environment.tourmateProviderApiBaseUrl + environment.tourmateProviderToursEndpointPath}`,
      new TourAssembler(),
    );
  }



  addCheckpoint(tourId: number, checkpoint: Checkpoint): Observable<Tour> {
    return this.http.post<TourResource>(
      environment.tourmateProviderApiBaseUrl +
      environment.tourmateProviderToursEndpointPath +
      `/${tourId}/checkpoints`,
      this.checkpointAssembler.toRequestFromEntity(checkpoint)
    ).pipe(map(resource => this.assembler.toEntityFromResource(resource)))
  }

  deleteCheckpoint(tourId: number, checkpointId: number): Observable<number> {
    return this.http.delete<number>(
      environment.tourmateProviderApiBaseUrl +
      environment.tourmateProviderToursEndpointPath +
      `/${tourId}/checkpoints/${checkpointId}`
    )

  }

  changeStatus(tourId: number, status: string): Observable<Tour> {
    switch (status) {
      case 'PUBLISHED': {
        return this.http.post<TourResource>(
          environment.tourmateProviderApiBaseUrl +
            environment.tourmateProviderToursEndpointPath +
            `/${tourId}/publish`,
          null,
        ).pipe(map(resource => this.assembler.toEntityFromResource(resource)));
      }
      case 'UNAVAILABLE': {
        return this.http.post<TourResource>(
          environment.tourmateProviderApiBaseUrl+
            environment.tourmateProviderToursEndpointPath +
            `/${tourId}/make-unavailable`,
          null,
        ).pipe(map(resource => this.assembler.toEntityFromResource(resource)));
      }
      default: return throwError(() => new Error(`Unsupported status: ${status}`));
    }
  }
}
