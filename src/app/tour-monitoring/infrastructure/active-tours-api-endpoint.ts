import {BaseApiEndpoint} from '../../shared/infrastructure/base-api-endpoint';
import {ActiveTour} from '../domain/model/active-tour.entity';
import {ActiveTourResource, ActiveToursResponse} from './active-tours-response';
import {ActiveTourAssembler} from './active-tour-assembler';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {catchError, map, throwError} from 'rxjs';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';



/**
 * Endpoint client for course CRUD operations.
 */
export class ActiveToursApiEndpoint extends BaseApiEndpoint<ActiveTour, ActiveTourResource, ActiveToursResponse, ActiveTourAssembler> {
  /**
   * Creates an instance of ActiveToursApiEndpoint.
   * @param http - The HttpClient to be used for making API requests.
   */
  constructor(http: HttpClient) {
    super(http, `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderActiveToursEndpointPath}`, new ActiveTourAssembler());
  }

  override create(activeTour: ActiveTour): Observable<ActiveTour> {
    const {id: _id, ...resource} = this.assembler.toResourceFromEntity(activeTour);
    return this.http.post<ActiveTourResource>(this.endpointUrl, resource).pipe(
      map(created => this.assembler.toEntityFromResource(created)),
      catchError(this.handleActiveTourError('Failed to create active tour')),
    );
  }

  override update(activeTour: ActiveTour, id: number): Observable<ActiveTour> {
    const resource = this.assembler.toResourceFromEntity(activeTour);
    return this.http.put<ActiveTourResource>(`${this.endpointUrl}/${id}`, resource).pipe(
      map(updated => this.assembler.toEntityFromResource(updated)),
      catchError(this.handleActiveTourError('Failed to update active tour')),
    );
  }

  private handleActiveTourError(operation: string) {
    return (error: HttpErrorResponse): Observable<never> => {
      const serverDetail =
        typeof error.error === 'object' && error.error !== null
          ? (error.error.details ?? error.error.detail ?? error.error.message)
          : null;
      if (typeof serverDetail === 'string' && serverDetail.trim() !== '') {
        return throwError(() => new Error(serverDetail.trim()));
      }
      return this.handleError(operation)(error);
    };
  }
}
