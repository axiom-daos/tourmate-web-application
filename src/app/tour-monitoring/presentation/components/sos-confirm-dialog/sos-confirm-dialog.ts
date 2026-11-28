import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';

export interface SosConfirmDialogData {
  tourId: number;
  role: 'GUIDE' | 'TOURIST';
}

export interface SosConfirmDialogResult {
  confirmed: boolean;
  reason: string;
}

/**
 * Accessible confirmation dialog to prevent accidental SOS emergency triggers on outdoor mobile devices.
 */
@Component({
  selector: 'app-sos-confirm-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sos-dialog" role="alertdialog" aria-labelledby="sos-dialog-title" aria-describedby="sos-dialog-desc">
      <div class="sos-dialog__header">
        <span class="sos-dialog__badge" aria-hidden="true">
          <mat-icon>sos</mat-icon>
        </span>
        <h2 id="sos-dialog-title" mat-dialog-title>{{ 'tourExecution.sos.dialog_title' | translate }}</h2>
      </div>

      <mat-dialog-content>
        <p id="sos-dialog-desc" class="sos-dialog__warning">
          {{ 'tourExecution.sos.dialog_warning' | translate }}
        </p>

        <mat-form-field appearance="outline" class="sos-dialog__field">
          <mat-label>{{ 'tourExecution.sos.reason_label' | translate }}</mat-label>
          <textarea
            matInput
            rows="3"
            [ngModel]="reason()"
            (ngModelChange)="reason.set($event)"
            [placeholder]="'tourExecution.sos.reason_placeholder' | translate"
          ></textarea>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end" class="sos-dialog__actions">
        <button
          mat-stroked-button
          type="button"
          class="sos-dialog__btn"
          cdkFocusInitial
          (click)="cancel()"
        >
          {{ 'common.cancel' | translate }}
        </button>
        <button
          mat-flat-button
          type="button"
          class="sos-dialog__btn sos-dialog__btn--confirm"
          (click)="confirm()"
        >
          <mat-icon aria-hidden="true">emergency_share</mat-icon>
          {{ 'tourExecution.sos.confirm_btn' | translate }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [
    `
      :host {
        --mat-sys-primary: var(--tm-forest);
        display: block;
      }
      .sos-dialog {
        padding: 0.5rem;
        color: var(--ink);
      }
      .sos-dialog__header {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.5rem 1rem 0;
      }
      .sos-dialog__badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--tm-accent);
        color: var(--tm-surface);
      }
      .sos-dialog__warning {
        margin: 0 0 1rem;
        color: var(--warm-ink);
        line-height: 1.5;
      }
      .sos-dialog__field {
        width: 100%;
      }
      .sos-dialog__actions {
        gap: 0.75rem;
        padding: 0.5rem 1rem 1rem;
      }
      .sos-dialog__btn {
        min-height: 44px;
        min-width: 44px;
      }
      .sos-dialog__btn--confirm {
        background: var(--tm-accent) !important;
        color: var(--tm-surface) !important;
        font-weight: 700;
      }
    `,
  ],
})
export class SosConfirmDialog {
  protected readonly dialogRef = inject(MatDialogRef<SosConfirmDialog, SosConfirmDialogResult>);
  protected readonly data = inject<SosConfirmDialogData>(MAT_DIALOG_DATA, { optional: true });
  protected readonly reason = signal('');

  protected cancel(): void {
    this.dialogRef.close({ confirmed: false, reason: '' });
  }

  protected confirm(): void {
    this.dialogRef.close({ confirmed: true, reason: this.reason().trim() });
  }
}
