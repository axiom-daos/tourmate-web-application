import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, catchError } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';
import { User } from '../../../../iam/domain/model/user.entity';
import { UserRole } from '../../../../iam/domain/model/value-object/user-role';
import { ProfilesStore } from '../../../application/profiles.store';
import { Profile } from '../../../domain/model/profile.entity';

@Component({
  selector: 'app-profile-view',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './profile-view.html',
  styleUrl: './profile-view.css',
})
export class ProfileView {
  readonly store = inject(ProfilesStore);
  readonly iamStore = inject(IamStore);
  readonly profiles = this.store.profiles;
  readonly loading = this.store.loading;
  readonly error = this.store.error;

  readonly formMode = signal<'none' | 'create' | 'edit'>('none');
  readonly formError = signal<string | null>(null);
  readonly saving = signal(false);

  #fb = inject(FormBuilder);
  #translate = inject(TranslateService);
  #destroyRef = inject(DestroyRef);
  #route = inject(ActivatedRoute);
  #selectedProfileId = signal<number | null>(null);

  readonly profileForm = this.#fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    userId: [0, [Validators.required, Validators.min(1)]],
  });

  readonly selectedProfile = computed(() =>
    this.profiles().find((profile) => profile.id === this.#selectedProfileId()),
  );

  readonly availableIamUsers = computed(() => {
    const takenUserIds = new Set(this.profiles().map((profile) => Number(profile.userId)));
    return this.iamStore.users().filter((user) => !takenUserIds.has(Number(user.id)));
  });

  constructor() {
    this.loadProfiles();
  }

  loadProfiles(): void {
    this.store
      .loadProfiles()
      .pipe(
        takeUntilDestroyed(this.#destroyRef),
        catchError(() => EMPTY),
      )
      .subscribe((profiles) => {
        const queryProfileId = Number(this.#route.snapshot.queryParamMap.get('profileId'));
        if (
          Number.isSafeInteger(queryProfileId) &&
          profiles.some((profile) => profile.id === queryProfileId)
        ) {
          this.#selectedProfileId.set(queryProfileId);
          return;
        }

        const signedInUserId = this.iamStore.currentUserId();
        if (signedInUserId !== null) {
          const matchingProfile = profiles.find(
            (profile) => Number(profile.userId) === Number(signedInUserId),
          );
          if (matchingProfile) {
            this.#selectedProfileId.set(matchingProfile.id);
          }
        }
      });
  }

  selectProfileFromEvent(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }

    const value = event.target.value;
    if (value === '') {
      this.#selectedProfileId.set(null);
      return;
    }

    const id = Number(value);
    if (Number.isSafeInteger(id) && this.profiles().some((profile) => profile.id === id)) {
      this.#selectedProfileId.set(id);
      this.formMode.set('none');
      this.formError.set(null);
    }
  }

  openCreateForm(): void {
    const defaultUserId =
      this.iamStore.currentUserId() ?? this.availableIamUsers()[0]?.id ?? 0;
    this.profileForm.reset({
      firstName: '',
      lastName: '',
      email: '',
      userId: defaultUserId,
    });
    this.profileForm.controls.userId.enable();
    this.formError.set(null);
    this.formMode.set('create');
  }

  openEditForm(profile: Profile): void {
    this.profileForm.reset({
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      userId: profile.userId,
    });
    this.profileForm.controls.userId.disable();
    this.formError.set(null);
    this.formMode.set('edit');
  }

  cancelForm(): void {
    this.formMode.set('none');
    this.formError.set(null);
  }

  submitForm(): void {
    if (this.profileForm.invalid || this.saving()) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const mode = this.formMode();
    const { firstName, lastName, email, userId } = this.profileForm.getRawValue();
    this.saving.set(true);
    this.formError.set(null);

    if (mode === 'create') {
      this.store
        .createProfile({ firstName, lastName, email, userId: Number(userId) })
        .pipe(takeUntilDestroyed(this.#destroyRef))
        .subscribe({
          next: (created) => {
            this.saving.set(false);
            this.formMode.set('none');
            this.#selectedProfileId.set(created.id);
          },
          error: (err: unknown) => {
            this.saving.set(false);
            this.formError.set(err instanceof Error ? err.message : 'Failed to create profile');
          },
        });
      return;
    }

    const current = this.selectedProfile();
    if (mode === 'edit' && current) {
      this.store
        .updateProfile(current.id, { firstName, lastName, email }, current.userId)
        .pipe(takeUntilDestroyed(this.#destroyRef))
        .subscribe({
          next: (updated) => {
            this.saving.set(false);
            this.formMode.set('none');
            this.#selectedProfileId.set(updated.id);
          },
          error: (err: unknown) => {
            this.saving.set(false);
            this.formError.set(err instanceof Error ? err.message : 'Failed to update profile');
          },
        });
    }
  }

  deleteSelectedProfile(profile: Profile): void {
    const confirmText = this.#translate.instant('profiles.delete_confirm', {
      name: profile.fullName,
    });
    if (this.saving() || !window.confirm(confirmText)) {
      return;
    }

    this.saving.set(true);
    this.store
      .deleteProfile(profile.id)
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.formMode.set('none');
          this.#selectedProfileId.set(null);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.formError.set(err instanceof Error ? err.message : 'Failed to delete profile');
        },
      });
  }

  userForProfile(profile: Profile): User | undefined {
    return this.iamStore.users().find((user) => Number(user.id) === Number(profile.userId));
  }

  roleForProfile(profile: Profile): UserRole {
    return this.userForProfile(profile)?.role ?? UserRole.TOURIST;
  }

  roleLabel(role: UserRole): string {
    return this.#translate.instant(`profiles.roles.${role.toLocaleLowerCase()}`);
  }

  initials(profile: Profile): string {
    const initials = `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toLocaleUpperCase();
    return initials || '?';
  }
}
