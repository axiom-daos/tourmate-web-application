import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '../../../application/iam.store';

/**
 * IAM view to reset an individual user's password or reset all existing users' passwords to `12345678`.
 */
@Component({
  selector: 'app-reset-password',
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
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  protected readonly iamStore = inject(IamStore);
  protected readonly submitting = signal(false);
  protected readonly bulkSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successKey = signal<string | null>(null);
  protected readonly updatedCount = signal<number | null>(null);

  readonly #fb = inject(FormBuilder);
  readonly #destroyRef = inject(DestroyRef);

  protected readonly form = this.#fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    newPassword: ['12345678', [Validators.required, Validators.minLength(8)]],
  });

  protected selectExistingUsername(username: string): void {
    if (username) {
      this.form.controls.username.setValue(username);
    }
  }

  protected submitSingleReset(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successKey.set(null);

    const { username, newPassword } = this.form.getRawValue();
    this.iamStore
      .resetPassword({ username, newPassword })
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.successKey.set('iam.reset_password_success');
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Could not reset password',
          );
        },
      });
  }

  protected resetAllUsersToDefault(): void {
    if (this.bulkSubmitting()) return;

    this.bulkSubmitting.set(true);
    this.errorMessage.set(null);
    this.successKey.set(null);

    this.iamStore
      .resetAllPasswords('12345678')
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe({
        next: (result) => {
          this.bulkSubmitting.set(false);
          this.updatedCount.set(result.updatedUsersCount);
          this.successKey.set('iam.reset_all_success');
        },
        error: (err: unknown) => {
          this.bulkSubmitting.set(false);
          this.errorMessage.set(
            err instanceof Error ? err.message : 'Could not reset all user passwords',
          );
        },
      });
  }
}
