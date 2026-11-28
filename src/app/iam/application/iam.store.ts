import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { Observable, catchError, defer, finalize, retry, tap, throwError } from 'rxjs';
import { Agency } from '../domain/model/agency.entity';
import {
  AuthenticatedUser,
  ResetAllPasswordsResult,
  ResetPasswordCommand,
  SignInCommand,
  SignUpCommand,
} from '../domain/model/auth.commands';
import { Role } from '../domain/model/role.entity';
import { TourGuide } from '../domain/model/tour-guide.entity';
import { User } from '../domain/model/user.entity';
import { AuthStorage } from '../infrastructure/auth-storage';
import { IamApi } from '../infrastructure/iam-api';

@Injectable({ providedIn: 'root' })
export class IamStore {
  #api = inject(IamApi);
  #pendingRequests = 0;

  #usersSignal = signal<User[]>([]);
  readonly users = this.#usersSignal.asReadonly();

  #rolesSignal = signal<Role[]>([]);
  readonly roles = this.#rolesSignal.asReadonly();

  readonly currentUser = AuthStorage.session;
  readonly isSignedIn = computed(() => Boolean(this.currentUser()?.token));
  readonly currentUserId = computed(() => this.currentUser()?.id ?? null);
  readonly currentUsername = computed(() => this.currentUser()?.username ?? null);

  #agenciesSignal = signal<Agency[]>([]);
  readonly agencies = this.#agenciesSignal.asReadonly();

  #tourGuidesSignal = signal<TourGuide[]>([]);
  readonly tourGuides = this.#tourGuidesSignal.asReadonly();

  #loadingSignal = signal(false);
  readonly loading = this.#loadingSignal.asReadonly();

  #errorSignal = signal<string | null>(null);
  readonly error = this.#errorSignal.asReadonly();

  readonly userCount = computed(() => this.users().length);
  readonly agencyCount = computed(() => this.agencies().length);
  readonly tourGuideCount = computed(() => this.tourGuides().length);

  constructor() {
    this.loadAll();
  }

  loadAll(): void {
    this.loadUsers();
    this.loadRoles();
    this.loadAgencies();
    this.loadTourGuides();
  }

  loadUsers(): void {
    this.#execute(
      this.#api.getUsers(),
      (users) => {
        this.#usersSignal.set(users);
        this.assignUsersToTourGuides();
      },
      'Failed to load users',
    );
  }

  loadRoles(): void {
    this.#execute(
      this.#api.getRoles(),
      (roles) => this.#rolesSignal.set(roles),
      'Failed to load roles',
    );
  }

  loadAgencies(): void {
    this.#execute(
      this.#api.getAgencies(),
      (agencies) => this.#agenciesSignal.set(agencies),
      'Failed to load agencies',
    );
  }

  loadTourGuides(): void {
    this.#execute(
      this.#api.getTourGuides(),
      (tourGuides) => {
        this.#tourGuidesSignal.set(tourGuides);
        this.assignUsersToTourGuides();
      },
      'Failed to load tour guides',
    );
  }

  signIn(command: SignInCommand): Observable<AuthenticatedUser> {
    return defer(() => {
      this.#beginRequest();
      return this.#api.signIn(command).pipe(
        tap((session) => {
          const matchedUser = this.users().find(
            (u) =>
              Number(u.id) === Number(session.id) ||
              u.username.toLowerCase() === session.username.toLowerCase(),
          );
          const enrichedSession: AuthenticatedUser = matchedUser?.roles?.length
            ? { ...session, roles: [...matchedUser.roles] }
            : session;
          AuthStorage.save(enrichedSession);
          this.#api.getUser(session.id).subscribe({
            next: (user) => {
              if (user?.roles?.length) {
                AuthStorage.save({ ...session, roles: [...user.roles] });
              }
            },
            error: () => {
              // Keep initial session if user detail lookup fails
            },
          });
          this.loadUsers();
        }),
        catchError((error: unknown) => {
          this.#errorSignal.set(this.#formatError(error, 'Failed to sign in'));
          return throwError(() => error);
        }),
        finalize(() => this.#endRequest()),
      );
    });
  }

  signUp(command: SignUpCommand): Observable<User> {
    return defer(() => {
      this.#beginRequest();
      return this.#api.signUp(command).pipe(
        tap((created) => {
          this.#usersSignal.update((users) => {
            const exists = users.some((existing) => Number(existing.id) === Number(created.id));
            return exists
              ? users.map((existing) =>
                  Number(existing.id) === Number(created.id) ? created : existing,
                )
              : [...users, created];
          });
        }),
        catchError((error: unknown) => {
          this.#errorSignal.set(this.#formatError(error, 'Failed to register user'));
          return throwError(() => error);
        }),
        finalize(() => this.#endRequest()),
      );
    });
  }

  signOut(): void {
    AuthStorage.clear();
  }

  resetPassword(command: ResetPasswordCommand): Observable<User> {
    return defer(() => {
      this.#beginRequest();
      return this.#api.resetPassword(command).pipe(
        catchError((error: unknown) => {
          this.#errorSignal.set(this.#formatError(error, 'Failed to reset password'));
          return throwError(() => error);
        }),
        finalize(() => this.#endRequest()),
      );
    });
  }

  resetAllPasswords(newPassword = '12345678'): Observable<ResetAllPasswordsResult> {
    return defer(() => {
      this.#beginRequest();
      return this.#api.resetAllPasswords(newPassword).pipe(
        catchError((error: unknown) => {
          this.#errorSignal.set(this.#formatError(error, 'Failed to reset all passwords'));
          return throwError(() => error);
        }),
        finalize(() => this.#endRequest()),
      );
    });
  }

  getUserById = (id: number): Signal<User | undefined> =>
    computed(() => this.users().find((user) => Number(user.id) === Number(id)));

  getAgencyById = (id: number): Signal<Agency | undefined> =>
    computed(() => this.agencies().find((agency) => Number(agency.id) === Number(id)));

  getTourGuideById = (id: number): Signal<TourGuide | undefined> =>
    computed(() => this.tourGuides().find((tourGuide) => Number(tourGuide.id) === Number(id)));

  addAgency(agency: Agency): void {
    this.#execute(
      this.#api.createAgency(agency),
      (created) => this.#agenciesSignal.update((agencies) => [...agencies, created]),
      'Failed to create agency',
    );
  }

  updateAgency(agency: Agency): void {
    this.#execute(
      this.#api.updateAgency(agency),
      (updated) =>
        this.#agenciesSignal.update((agencies) =>
          agencies.map((existing) => (existing.id === updated.id ? updated : existing)),
        ),
      'Failed to update agency',
    );
  }

  deleteAgency(id: number): void {
    this.#execute(
      this.#api.deleteAgency(id),
      () =>
        this.#agenciesSignal.update((agencies) => agencies.filter((agency) => agency.id !== id)),
      'Failed to delete agency',
    );
  }

  addTourGuide(tourGuide: TourGuide): void {
    this.#execute(
      this.#api.createTourGuide(tourGuide),
      (created) => this.#tourGuidesSignal.update((guides) => [...guides, created]),
      'Failed to create tour guide',
    );
  }

  updateTourGuide(tourGuide: TourGuide): void {
    this.#execute(
      this.#api.updateTourGuide(tourGuide),
      (updated) =>
        this.#tourGuidesSignal.update((guides) =>
          guides.map((existing) => (existing.id === updated.id ? updated : existing)),
        ),
      'Failed to update tour guide',
    );
  }

  deleteTourGuide(id: number): void {
    this.#execute(
      this.#api.deleteTourGuide(id),
      () =>
        this.#tourGuidesSignal.update((guides) => guides.filter((guide) => guide.id !== id)),
      'Failed to delete tour guide',
    );
  }

  private assignUsersToTourGuides = (): void => {
    this.#tourGuidesSignal.update((tourGuides) =>
      tourGuides.map((tourGuide) => this.assignUserToTourGuide(tourGuide)),
    );
  };

  private assignUserToTourGuide = (tourGuide: TourGuide): TourGuide => {
    const userId = tourGuide.userId ?? 0;
    tourGuide.user = userId
      ? (this.users().find((user) => Number(user.id) === Number(userId)) ?? null)
      : null;
    return tourGuide;
  };

  #beginRequest(): void {
    this.#pendingRequests += 1;
    this.#loadingSignal.set(true);
    this.#errorSignal.set(null);
  }

  #endRequest(): void {
    this.#pendingRequests = Math.max(0, this.#pendingRequests - 1);
    this.#loadingSignal.set(this.#pendingRequests > 0);
  }

  #execute<T>(request: Observable<T>, onSuccess: (result: T) => void, fallback: string): void {
    this.#beginRequest();

    request
      .pipe(
        retry(1),
        finalize(() => this.#endRequest()),
      )
      .subscribe({
        next: onSuccess,
        error: (error: unknown) => this.#errorSignal.set(this.#formatError(error, fallback)),
      });
  }

  #formatError(error: unknown, fallback: string): string {
    if (error instanceof Error) {
      return error.message.includes('Resource not found')
        ? `${fallback}: Not found`
        : error.message;
    }
    return fallback;
  }
}
