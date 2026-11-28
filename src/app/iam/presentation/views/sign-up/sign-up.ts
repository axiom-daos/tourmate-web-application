import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, map, of, switchMap } from 'rxjs';
import { ProfilesStore } from '../../../../profiles/application/profiles.store';
import { IamStore } from '../../../application/iam.store';
import { UserRole } from '../../../domain/model/value-object/user-role';

@Component({
  selector: 'app-sign-up',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUp {
  readonly errorMessage = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly availableRoles = [
    UserRole.TOURIST,
    UserRole.GUIDE,
    UserRole.AGENCY_OWNER,
    UserRole.ADMIN,
  ];

  #fb = inject(FormBuilder);
  #iamStore = inject(IamStore);
  #profilesStore = inject(ProfilesStore);
  #router = inject(Router);
  #destroyRef = inject(DestroyRef);

  readonly form = this.#fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: [UserRole.TOURIST, [Validators.required]],
  });

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const { firstName, lastName, email, username, password, role } = this.form.getRawValue();

    this.#iamStore
      .signUp({ username, password, roles: [role] })
      .pipe(
        switchMap((createdUser) =>
          this.#iamStore.signIn({ username, password }).pipe(
            catchError(() => of(null)),
            switchMap(() =>
              this.#profilesStore.createProfile({
                firstName,
                lastName,
                email,
                userId: createdUser.id,
              }),
            ),
            map((profile) => profile.id),
          ),
        ),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe({
        next: (profileId) => {
          this.submitting.set(false);
          void this.#router.navigate(['/profiles'], { queryParams: { profileId } });
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(
            error instanceof Error ? error.message : 'Could not complete registration',
          );
        },
      });
  }
}
