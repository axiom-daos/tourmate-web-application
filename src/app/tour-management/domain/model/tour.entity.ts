import {BaseEntity} from '../../../shared/domain/model/base-entity';
import {TourDetails} from './tour-details.entity';
import { Checkpoint } from './checkpoint.entity';

export class Tour implements BaseEntity {
  #id: number;
  #agencyId: number;
  #details: TourDetails;
  #status: string;
  #checkpoints: Checkpoint[];

  constructor(tour: {
    id: number;
    agencyId: number;
    details: TourDetails;
    status: string;
    checkpoints?: Checkpoint[];
  }) {
    this.#id = tour.id;
    this.#agencyId = tour.agencyId;
    this.#details = tour.details;
    this.#status = tour.status;
    this.#checkpoints = tour.checkpoints ?? [];
  }

  get id(): number {
    return this.#id;
  }

  set id(value: number) {
    this.#id = value;
  }

  get agencyId(): number {
    return this.#agencyId;
  }

  set agencyId(value: number) {
    this.#agencyId = value;
  }

  get details(): TourDetails {
    return this.#details;
  }

  set details(value: TourDetails) {
    this.#details = value;
  }

  get status(): string {
    return this.#status;
  }

  set status(value: string) {
    this.#status = value;
  }

  get checkpoints(): Checkpoint[] {
    return this.#checkpoints;
  }
  
  set checkpoints(value: Checkpoint[]) {
    this.#checkpoints = value;
  }
}
