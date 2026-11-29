import { Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { TourManagementStore } from '../../../application/tour-management-store';
import { Checkpoint } from '../../../domain/model/checkpoint.entity';

@Component({
  imports: [
    TranslatePipe,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    MatButton,
    ReactiveFormsModule,
  ],
  selector: 'app-checkpoint-form',
  styleUrl: './checkpoint-form.css',
  templateUrl: './checkpoint-form.html',
})
export class CheckpointForm {
  #store: TourManagementStore = inject(TourManagementStore);
  #fb: FormBuilder = inject(FormBuilder);
  #router: Router = inject(Router);
  #route: ActivatedRoute = inject(ActivatedRoute);

  protected tourId = Number(this.#route.snapshot.paramMap.get('id'));
  protected readonly maxOrder = (this.#store.getCheckpointsByTourId(this.tourId)()?.length ?? 0) + 1;

  protected form = this.#fb.group({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    x: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(-180), Validators.max(180)],
    }),
    y: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(-90), Validators.max(90)],
    }),
    orderIndex: new FormControl<number | null>(this.maxOrder, {
      validators: [Validators.required, Validators.min(1)],
    }),
    description: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  protected submit() {
    if (this.form.invalid) return;

    const value = this.form.getRawValue();
    const checkpoint: Checkpoint = new Checkpoint({
      id: 0,
      name: value.name,
      longitude: value.x!,
      latitude: value.y!,
      orderIndex: value.orderIndex!,
      description: value.description,
    });

    this.#store.addCheckpoint(this.tourId, checkpoint)
    this.#back()
  }

  protected cancel() {
    this.#back();
  }

  #back() {
    this.#router.navigate(['management/tours', this.tourId, 'checkpoints']).then();
  }
}

