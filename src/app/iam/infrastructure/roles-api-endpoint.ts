import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { Role } from '../domain/model/role.entity';
import { RoleAssembler } from './role-assembler';
import { RoleResource, RolesResponse } from './role-response';

export class RolesApiEndpoint extends BaseApiEndpoint<
  Role,
  RoleResource,
  RolesResponse,
  RoleAssembler
> {
  constructor(http: HttpClient) {
    super(
      http,
      `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderRolesEndpointPath}`,
      new RoleAssembler(),
    );
  }

  override getAll(): Observable<Role[]> {
    return this.http.get<RolesResponse | RoleResource[]>(this.endpointUrl).pipe(
      map((response) =>
        Array.isArray(response)
          ? response.map((resource) => this.assembler.toEntityFromResource(resource))
          : this.assembler.toEntitiesFromResponse(response),
      ),
      catchError(this.handleError('Failed to fetch roles')),
    );
  }
}
