import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { User } from '../domain/model/user.entity';
import { UserRole } from '../domain/model/value-object/user-role';
import { AuthStorage } from './auth-storage';
import { authenticationInterceptor } from './authentication.interceptor';
import { TokensApiEndpoint } from './tokens-api-endpoint';
import { UsersApiEndpoint } from './users-api-endpoint';

describe('UsersApiEndpoint & TokensApiEndpoint', () => {
  let usersEndpoint: UsersApiEndpoint;
  let tokensEndpoint: TokensApiEndpoint;
  let httpTesting: HttpTestingController;
  const usersUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderUsersEndpointPath}`;
  const tokensUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderTokensEndpointPath}`;

  beforeEach(() => {
    AuthStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authenticationInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpClient);
    usersEndpoint = new UsersApiEndpoint(http);
    tokensEndpoint = new TokensApiEndpoint(http);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    AuthStorage.clear();
    httpTesting.verify();
  });

  it('maps user responses without logging or exposing password hashes', () => {
    const log = vi.spyOn(console, 'log');
    AuthStorage.save({ id: 5, username: 'ana.ramos', token: 'jwt-token-123' });
    let users: User[] = [];

    usersEndpoint.getAll().subscribe((result) => (users = result));
    const req = httpTesting.expectOne(usersUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-token-123');
    req.flush([
      {
        id: 5,
        username: 'ana.ramos',
        roles: [UserRole.GUIDE],
        password: 'server-managed-secret',
      },
    ]);

    expect(log).not.toHaveBeenCalled();
    expect(users).toHaveLength(1);
    expect(users[0].username).toBe('ana.ramos');
    expect(users[0].role).toBe(UserRole.GUIDE);
    expect('password' in users[0]).toBe(false);
    log.mockRestore();
  });

  it('posts sign-up credentials to /api/v1/users without bearer header', () => {
    AuthStorage.save({ id: 1, username: 'existing', token: 'jwt-token-123' });
    let created: User | undefined;

    usersEndpoint
      .signUp({
        username: 'ana.ramos',
        password: 'SecurePass123!',
        roles: [UserRole.GUIDE],
      })
      .subscribe((user) => (created = user));

    const request = httpTesting.expectOne(usersUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(request.request.body).toEqual({
      username: 'ana.ramos',
      password: 'SecurePass123!',
      roles: ['ROLE_TOUR_GUIDE'],
    });
    request.flush({
      id: 5,
      username: 'ana.ramos',
      roles: ['ROLE_TOUR_GUIDE'],
    });

    expect(created?.id).toBe(5);
    expect(created?.username).toBe('ana.ramos');
  });

  it('posts sign-in credentials to /api/v1/tokens and returns the JWT session', () => {
    let token = '';

    tokensEndpoint
      .signIn({ username: 'ana.ramos', password: 'SecurePass123!' })
      .subscribe((session) => (token = session.token));

    const request = httpTesting.expectOne(tokensUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      username: 'ana.ramos',
      password: 'SecurePass123!',
    });
    request.flush({
      id: 5,
      username: 'ana.ramos',
      token: 'jwt-abc-xyz',
    });

    expect(token).toBe('jwt-abc-xyz');
  });

  it('puts reset-password request and posts reset-all-passwords to 12345678', () => {
    let updatedUser: User | undefined;
    usersEndpoint
      .resetPassword({ username: 'ana.ramos', newPassword: '12345678' })
      .subscribe((u) => (updatedUser = u));

    const resetReq = httpTesting.expectOne(`${usersUrl}/reset-password`);
    expect(resetReq.request.method).toBe('PUT');
    expect(resetReq.request.body).toEqual({
      username: 'ana.ramos',
      newPassword: '12345678',
    });
    resetReq.flush({
      id: 5,
      username: 'ana.ramos',
      roles: ['ROLE_TOUR_GUIDE'],
    });
    expect(updatedUser?.username).toBe('ana.ramos');

    let bulkCount = 0;
    usersEndpoint
      .resetAllPasswords('12345678')
      .subscribe((res) => (bulkCount = res.updatedUsersCount));

    const bulkReq = httpTesting.expectOne(`${usersUrl}/reset-all-passwords`);
    expect(bulkReq.request.method).toBe('POST');
    expect(bulkReq.request.body).toEqual({ newPassword: '12345678' });
    bulkReq.flush({
      updatedUsersCount: 4,
      message: 'Successfully reset passwords for 4 users',
    });
    expect(bulkCount).toBe(4);
  });
});
