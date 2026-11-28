import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthenticatedUser, SignInCommand } from '../domain/model/auth.commands';
import { AuthenticatedUserResource, SignInRequest } from './auth-response';

/**
 * Endpoint client for IAM token generation (`POST /api/v1/tokens`).
 */
export class TokensApiEndpoint {
  readonly #endpointUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderTokensEndpointPath}`;

  constructor(private readonly http: HttpClient) {}

  signIn(command: SignInCommand): Observable<AuthenticatedUser> {
    const payload: SignInRequest = {
      username: command.username.trim(),
      password: command.password,
    };

    return this.http.post<AuthenticatedUserResource>(this.#endpointUrl, payload).pipe(
      map((resource) => ({
        id: Number(resource.id),
        username: String(resource.username ?? '').trim(),
        token: String(resource.token ?? ''),
      })),
      catchError((error: HttpErrorResponse) => {
        const serverDetail =
          typeof error.error === 'object' && error.error !== null
            ? (error.error.details ?? error.error.detail ?? error.error.message)
            : null;
        if (typeof serverDetail === 'string' && serverDetail.trim() !== '') {
          return throwError(() => new Error(serverDetail.trim()));
        }
        if (error.status === 404) {
          return throwError(() => new Error('User not found'));
        }
        return throwError(() => new Error('Invalid username or password'));
      }),
    );
  }
}
