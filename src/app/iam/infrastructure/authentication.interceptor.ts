import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuthStorage } from './auth-storage';

/**
 * Attaches the IAM JWT Bearer token to requests targeting the TourMate backend API.
 */
export const authenticationInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(environment.tourmateProviderApiBaseUrl)) {
    return next(request);
  }

  const isPublicAuthRequest =
    (request.method === 'POST' &&
      (request.url.endsWith(environment.tourmateProviderTokensEndpointPath) ||
        request.url.endsWith(environment.tourmateProviderUsersEndpointPath) ||
        request.url.endsWith('/users/reset-password') ||
        request.url.endsWith('/users/reset-all-passwords'))) ||
    (request.method === 'PUT' &&
      (request.url.endsWith('/users/reset-password') || request.url.endsWith('/password')));

  if (isPublicAuthRequest) {
    return next(request);
  }

  const session = AuthStorage.load();
  if (!session?.token) {
    return next(request);
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.token}`,
    'X-Actor-Id': String(session.id),
  };
  if (session.roles?.length) {
    headers['X-Actor-Roles'] = session.roles.join(',');
  }

  return next(
    request.clone({
      setHeaders: headers,
    }),
  );
};
