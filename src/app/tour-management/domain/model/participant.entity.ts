import { BaseEntity } from '../../../shared/domain/model/base-entity';

export class Participant {


  #userId: number
  #joinedAt: Date

  constructor(participant: {
    userId: number,
    joinedAt: Date
  }) {
    this.#userId = participant.userId
    this.#joinedAt = participant.joinedAt
  }

  get userId(): number {
    return this.#userId
  }

  set userId(value: number) {
    this.#userId = value
  }

  get joinedAt(): Date {
    return this.#joinedAt
  }

  set joinedAt(value: Date) {
    this.#joinedAt = value
  }
}
