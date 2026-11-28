import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';
import { Profile } from '../domain/model/profile.entity';
import { ProfilesApiEndpoint } from './profiles-api-endpoint';

@Injectable({ providedIn: 'root' })
export class ProfilesApi extends BaseApi {
  #endpoint = new ProfilesApiEndpoint(inject(HttpClient));

  getProfiles = (): Observable<Profile[]> => this.#endpoint.getAll();

  getProfileById = (id: number): Observable<Profile> => this.#endpoint.getById(id);

  getProfileByUserId = (userId: number): Observable<Profile> =>
    this.#endpoint.getByUserId(userId);

  createProfile = (profile: Profile): Observable<Profile> => this.#endpoint.create(profile);

  updateProfile = (profile: Profile): Observable<Profile> =>
    this.#endpoint.update(profile, profile.id);

  deleteProfile = (id: number): Observable<void> => this.#endpoint.delete(id);
}
