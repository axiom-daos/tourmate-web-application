import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { ParticipantResource, ParticipantResponse } from './participant-response';
import { Participant } from '../domain/model/participant.entity';

export class ParticipantAssembler {
  toEntityFromResource(resource: ParticipantResource): Participant {
    return new Participant({
      userId: resource.userId,
      joinedAt: resource.joinedAt,
    });
  }

  toResourceFromEntity(entity: Participant): ParticipantResource {
    return {
      userId: entity.userId,
      joinedAt: entity.joinedAt
    }
  }
}
