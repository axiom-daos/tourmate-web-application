import { Component, computed, inject } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TourManagementStore } from '../../../application/tour-management-store';
import { IamStore } from '../../../../iam/application/iam.store';
import { Participant } from '../../../domain/model/participant.entity';
import { TranslatePipe } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';

@Component({
  imports: [
    TranslatePipe,
    MatButton,
    MatError,
    MatFormField,
    MatLabel,
    MatSelect,
    ReactiveFormsModule,
    MatOption,
  ],
  selector: 'app-participant-form',
  styleUrl: './participant-form.css',
  templateUrl: './participant-form.html',
})
export class ParticipantForm {
  #fb = inject(FormBuilder);
  #route = inject(ActivatedRoute);
  #router = inject(Router);
  #store = inject(TourManagementStore);
  protected readonly iamStore = inject(IamStore);

  protected readonly tourScheduleId = Number(this.#route.snapshot.paramMap.get('id'));

  protected readonly users = computed(() =>
    this.iamStore.users().filter((u) => u.role === 'ROLE_USER'),
  );
  protected form = this.#fb.group({
    userId: new FormControl<number | null>(null, { validators: [Validators.required] }),
  });

  protected submit() {
    if (this.form.invalid) return;

    const participant: Participant = new Participant({
      userId: this.form.getRawValue().userId!,
      joinedAt: new Date(),
    });

    this.#store.addParticipant(this.tourScheduleId, participant);
    this.back();
  }

  protected back() {
    this.#router.navigate(['management/tour-schedules', this.tourScheduleId, 'participants']).then();
  }
}
