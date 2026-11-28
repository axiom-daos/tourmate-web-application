import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import {
  ResetAllPasswordsResult,
  ResetPasswordCommand,
  SignUpCommand,
} from '../domain/model/auth.commands';
import { User } from '../domain/model/user.entity';
import { UserAssembler } from './user-assembler';
import { UserResource, UsersResponse } from './user-response';

export class UsersApiEndpoint extends BaseApiEndpoint<
  User,
  UserResource,
  UsersResponse,
  UserAssembler
> {
  constructor(http: HttpClient) {
    const url = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderUsersEndpointPath}`;
    super(http, url, new UserAssembler());
  }

  override getAll(): Observable<User[]> {
    return this.http.get<UsersResponse | UserResource[]>(this.endpointUrl).pipe(
      map((response) =>
        Array.isArray(response)
          ? response.map((resource) => this.assembler.toEntityFromResource(resource))
          : this.assembler.toEntitiesFromResponse(response),
      ),
      catchError(this.handleIamError('Failed to fetch users')),
    );
  }

  signUp(command: SignUpCommand): Observable<User> {
    const payload = this.assembler.toSignUpRequest(command);
    return this.http.post<UserResource>(this.endpointUrl, payload).pipe(
      map((created) => this.assembler.toEntityFromResource(created)),
      catchError(this.handleIamError('Failed to register user')),
    );
  }

  resetPassword(command: ResetPasswordCommand): Observable<User> {
    return this.http
      .put<UserResource>(`${this.endpointUrl}/reset-password`, {
        username: command.username.trim(),
        newPassword: command.newPassword,
      })
      .pipe(
        map((updated) => this.assembler.toEntityFromResource(updated)),
        catchError(this.handleIamError('Failed to reset user password')),
      );
  }

  resetPasswordById(userId: number, newPassword: string): Observable<User> {
    return this.http
      .put<UserResource>(`${this.endpointUrl}/${userId}/password`, { newPassword })
      .pipe(
        map((updated) => this.assembler.toEntityFromResource(updated)),
        catchError(this.handleIamError('Failed to reset user password')),
      );
  }

  resetAllPasswords(newPassword = '12345678'): Observable<ResetAllPasswordsResult> {
    return this.http
      .post<ResetAllPasswordsResult>(`${this.endpointUrl}/reset-all-passwords`, {
        newPassword,
      })
      .pipe(catchError(this.handleIamError('Failed to reset all user passwords')));
  }

  private handleIamError(operation: string) {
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
