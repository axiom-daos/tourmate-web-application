import { HttpClient, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { Profile } from '../domain/model/profile.entity';
import { ProfilesApiEndpoint } from './profiles-api-endpoint';

describe('ProfilesApiEndpoint', () => {
  let endpoint: ProfilesApiEndpoint;
  let httpTesting: HttpTestingController;
  const profilesUrl = `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderProfilesEndpointPath}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    endpoint = new ProfilesApiEndpoint(TestBed.inject(HttpClient));
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    vi.restoreAllMocks();
  });

  it('maps profile collections from /api/v1/profiles without logging', () => {
    const log = vi.spyOn(console, 'log');
    let profiles: Profile[] = [];

    endpoint.getAll().subscribe((result) => (profiles = result));
    httpTesting.expectOne(profilesUrl).flush([
      {
        id: 8,
        firstName: 'Lucia',
        lastName: 'Quispe',
        email: 'lucia@example.com',
        userId: 3,
      },
    ]);

    expect(log).not.toHaveBeenCalled();
    expect(profiles).toHaveLength(1);
    expect(profiles[0].fullName).toBe('Lucia Quispe');
    expect(profiles[0].userId).toBe(3);
    log.mockRestore();
  });

  it('fetches a profile by userId via /api/v1/profiles/user/{userId}', () => {
    let loaded: Profile | undefined;

    endpoint.getByUserId(3).subscribe((profile) => (loaded = profile));
    const req = httpTesting.expectOne(`${profilesUrl}/user/3`);
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 8,
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 3,
    });

    expect(loaded?.id).toBe(8);
    expect(loaded?.userId).toBe(3);
  });

  it('creates and updates profiles using backend request schemas', () => {
    const draft = new Profile({
      id: 0,
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 3,
    });

    endpoint.create(draft).subscribe();
    const createReq = httpTesting.expectOne(profilesUrl);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 3,
    });
    createReq.flush({
      id: 8,
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 3,
    });

    const edited = new Profile({
      id: 8,
      firstName: 'Lucia Maria',
      lastName: 'Quispe',
      email: 'lucia.m@example.com',
      userId: 3,
    });
    endpoint.update(edited, 8).subscribe();
    const updateReq = httpTesting.expectOne(`${profilesUrl}/8`);
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual({
      firstName: 'Lucia Maria',
      lastName: 'Quispe',
      email: 'lucia.m@example.com',
    });
    updateReq.flush({
      id: 8,
      firstName: 'Lucia Maria',
      lastName: 'Quispe',
      email: 'lucia.m@example.com',
      userId: 3,
    });
  });
});
