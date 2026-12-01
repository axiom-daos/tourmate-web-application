import { Component, computed, inject } from '@angular/core';
import { TourManagementStore } from '../../../application/tour-management-store';
import { IamStore } from '../../../../iam/application/iam.store';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';

@Component({
  imports: [MatIcon, TranslatePipe, MatButton],
  selector: 'app-participant-list',
  styleUrl: './participant-list.css',
  templateUrl: './participant-list.html',
})
export class ParticipantList {
  protected readonly store = inject(TourManagementStore);
  protected readonly iamStore = inject(IamStore);
  #router = inject(Router);
  #route = inject(ActivatedRoute);

  protected readonly tourScheduleId = Number(this.#route.snapshot.paramMap.get('id'));
  protected readonly tourSchedule = this.store.getTourScheduleById(this.tourScheduleId);

  protected readonly participants = computed(() => {
    const users = this.iamStore.users();
    return (this.tourSchedule()?.participants ?? []).map((p) => ({
      user: users.find((u) => u.id === p.userId),
      userId: p.userId,
    }));
  });

  protected back() {
    this.#router.navigate(['management/tour-schedules']).then();
  }
}
