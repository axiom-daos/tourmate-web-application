import { Component, computed, inject } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TourManagementStore } from '../../../application/tour-management-store';

@Component({
  imports: [MatButton, MatIcon, TranslatePipe, MatIconButton],
  selector: 'app-checkpoint-list',
  styleUrl: './checkpoint-list.css',
  templateUrl: './checkpoint-list.html',
})
export class CheckpointList {
  protected readonly store: TourManagementStore = inject(TourManagementStore);
  #router: Router = inject(Router);
  #route: ActivatedRoute = inject(ActivatedRoute);
  protected tourId: number = Number(this.#route.snapshot.paramMap.get('id'));

  protected readonly checkpoints = computed(() =>
    [...(this.store.getCheckpointsByTourId(this.tourId)() ?? [])].sort(
      (a, b) => a.orderIndex - b.orderIndex,
    ),
  );

  protected deleteThis(tourId: number, checkpointId: number) {
    this.store.deleteCheckpoint(tourId, checkpointId)
  }

  protected back() {
    this.#router.navigate(['management/tours']).then();
  }

  protected navigateToNew() {
    this.#router.navigate(['management/tours', this.tourId, 'checkpoints', 'new']).then();
  }
}
