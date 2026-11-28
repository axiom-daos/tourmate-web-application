import {BaseApiEndpoint} from '../../shared/infrastructure/base-api-endpoint';
import {Tour} from '../domain/model/tour.entity';
import {TourResource, ToursResponse} from './tour-response';
import {TourAssembler} from './tour-assembler';
import {HttpClient} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import { map, Observable, throwError } from 'rxjs';


export class ToursApiEndpoint extends BaseApiEndpoint<
  Tour,
  TourResource,
  ToursResponse,
  TourAssembler
> {
  constructor(http: HttpClient) {
    super(
      http,
      `${environment.toursApiBaseUrl + environment.tourmateProviderToursEndpointPath}`,
      new TourAssembler(),
    );
  }

  changeStatus(tourId: number, status: string): Observable<Tour> {
    switch (status) {
      case 'PUBLISHED': {
        return this.http.post<TourResource>(
          environment.toursApiBaseUrl +
            environment.tourmateProviderToursEndpointPath +
            `/${tourId}/publish`,
          null,
        ).pipe(map(resource => this.assembler.toEntityFromResource(resource)));
      }
      case 'UNAVAILABLE': {
        return this.http.post<TourResource>(
          environment.toursApiBaseUrl+
            environment.tourmateProviderToursEndpointPath +
            `/${tourId}/make-unavailable`,
          null,
        ).pipe(map(resource => this.assembler.toEntityFromResource(resource)));
      }
      default: return throwError(() => new Error(`Unsupported status: ${status}`));
    }
  }
}
