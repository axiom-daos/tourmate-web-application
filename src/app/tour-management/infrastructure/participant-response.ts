import { BaseResource } from '../../shared/infrastructure/base-response';

export interface ParticipantResource {

  userId: number,
  joinedAt: Date
}

export interface ParticipantResponse {

  participants: ParticipantResource[]
}
