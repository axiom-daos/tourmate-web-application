import { computed, Injectable, inject, Signal, signal } from '@angular/core';
import { EMPTY, Observable, catchError, defer, finalize, tap, throwError } from 'rxjs';
import { Profile } from '../domain/model/profile.entity';
import { CreateProfileRequest, UpdateProfileRequest } from '../infrastructure/profile-response';
import { ProfilesApi } from '../infrastructure/profiles-api';

@Injectable({ providedIn: 'root' })
export class ProfilesStore {
  #api = inject(ProfilesApi);
  #profilesSignal = signal<Profile[]>([]);
  #loadingSignal = signal(false);
  #errorSignal = signal<string | null>(null);
  #initialized = false;

  readonly profiles = this.#profilesSignal.asReadonly();
  readonly loading = this.#loadingSignal.asReadonly();
  readonly error = this.#errorSignal.asReadonly();

  ensureLoaded(): void {
    if (this.#initialized || this.#loadingSignal()) {
      return;
    }
    this.#initialized = true;
    this.loadProfiles()
      .pipe(catchError(() => EMPTY))
      .subscribe();
  }

  getProfileById = (id: number): Signal<Profile | undefined> =>
    computed(() => this.profiles().find((profile) => Number(profile.id) === Number(id)));

  getProfileByUserId = (userId: number): Signal<Profile | undefined> =>
    computed(() => this.profiles().find((profile) => Number(profile.userId) === Number(userId)));

  loadProfiles(): Observable<Profile[]> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      return this.#api.getProfiles().pipe(
        tap((profiles) => {
          this.#initialized = true;
          this.#profilesSignal.set(profiles);
        }),
        catchError((error: unknown) => this.#handleError(error, 'Failed to load profiles')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  loadProfileById(id: number): Observable<Profile> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      return this.#api.getProfileById(id).pipe(
        tap((profile) => this.#upsertProfile(profile)),
        catchError((error: unknown) => this.#handleError(error, 'Failed to load profile')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  loadProfileByUserId(userId: number): Observable<Profile> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      return this.#api.getProfileByUserId(userId).pipe(
        tap((profile) => this.#upsertProfile(profile)),
        catchError((error: unknown) => this.#handleError(error, 'Failed to load profile')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  createProfile(input: CreateProfileRequest): Observable<Profile> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      const entity = new Profile({
        id: 0,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        userId: input.userId,
      });

      return this.#api.createProfile(entity).pipe(
        tap((created) => this.#upsertProfile(created)),
        catchError((error: unknown) => this.#handleError(error, 'Failed to create profile')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  updateProfile(id: number, input: UpdateProfileRequest, userId = 1): Observable<Profile> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      const existing = this.profiles().find((candidate) => candidate.id === id);
      const entity = new Profile({
        id,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        userId: existing?.userId ?? userId,
      });

      return this.#api.updateProfile(entity).pipe(
        tap((updated) => this.#upsertProfile(updated)),
        catchError((error: unknown) => this.#handleError(error, 'Failed to update profile')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  deleteProfile(id: number): Observable<void> {
    return defer(() => {
      this.#loadingSignal.set(true);
      this.#errorSignal.set(null);

      return this.#api.deleteProfile(id).pipe(
        tap(() =>
          this.#profilesSignal.update((profiles) =>
            profiles.filter((candidate) => candidate.id !== id),
          ),
        ),
        catchError((error: unknown) => this.#handleError(error, 'Failed to delete profile')),
        finalize(() => this.#loadingSignal.set(false)),
      );
    });
  }

  #upsertProfile(profile: Profile): void {
    this.#profilesSignal.update((profiles) => {
      const exists = profiles.some((candidate) => candidate.id === profile.id);
      return exists
        ? profiles.map((candidate) => (candidate.id === profile.id ? profile : candidate))
        : [...profiles, profile];
    });
  }

  #handleError(error: unknown, fallback: string): Observable<never> {
    const message = error instanceof Error ? error.message : fallback;
    this.#errorSignal.set(message);
    return throwError(() => error);
  }
}
