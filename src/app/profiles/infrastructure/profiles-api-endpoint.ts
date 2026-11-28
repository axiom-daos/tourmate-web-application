import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { Profile } from '../domain/model/profile.entity';
import { ProfileAssembler } from './profile-assembler';
import { ProfileResource, ProfilesResponse } from './profile-response';

export class ProfilesApiEndpoint extends BaseApiEndpoint<
  Profile,
  ProfileResource,
  ProfilesResponse,
  ProfileAssembler
> {
  constructor(http: HttpClient) {
    super(
      http,
      `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderProfilesEndpointPath}`,
      new ProfileAssembler(),
    );
  }

  override getAll(): Observable<Profile[]> {
    return this.http.get<ProfilesResponse | ProfileResource[]>(this.endpointUrl).pipe(
      map((response) =>
        Array.isArray(response)
          ? response.map((resource) => this.assembler.toEntityFromResource(resource))
          : this.assembler.toEntitiesFromResponse(response),
      ),
      catchError(this.handleProfileError('Failed to fetch profiles')),
    );
  }

  override getById(id: number): Observable<Profile> {
    return this.http.get<ProfileResource>(`${this.endpointUrl}/${id}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleProfileError('Failed to fetch profile')),
    );
  }

  getByUserId(userId: number): Observable<Profile> {
    return this.http.get<ProfileResource>(`${this.endpointUrl}/user/${userId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleProfileError('Failed to fetch profile by user ID')),
    );
  }

  override create(profile: Profile): Observable<Profile> {
    const payload = this.assembler.toCreateRequest(profile);
    return this.http.post<ProfileResource>(this.endpointUrl, payload).pipe(
      map((created) => this.assembler.toEntityFromResource(created)),
      catchError(this.handleProfileError('Failed to create profile')),
    );
  }

  override update(profile: Profile, id: number): Observable<Profile> {
    const payload = this.assembler.toUpdateRequest(profile);
    return this.http.put<ProfileResource>(`${this.endpointUrl}/${id}`, payload).pipe(
      map((updated) => this.assembler.toEntityFromResource(updated)),
      catchError(this.handleProfileError('Failed to update profile')),
    );
  }

  override delete(id: number): Observable<void> {
    return this.http.delete<unknown>(`${this.endpointUrl}/${id}`).pipe(
      map(() => undefined),
      catchError(this.handleProfileError('Failed to delete profile')),
    );
  }

  private handleProfileError(operation: string) {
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
