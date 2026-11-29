import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { Checkpoint } from '../domain/model/checkpoint.entity';
import {
  CheckpointResource,
  CheckpointsResponse,
  CreateCheckpointResource,
} from './checkpoint-response';

export class CheckpointAssembler
  implements BaseAssembler<Checkpoint, CheckpointResource, CheckpointsResponse>
{
  toEntityFromResource(resource: CheckpointResource): Checkpoint {
    return new Checkpoint({
      id: resource.id,
      name: resource.name,
      latitude: resource.coordinates.x,
      longitude: resource.coordinates.y,
      orderIndex: resource.order,
      description: resource.description,
    });
  }

  toResourceFromEntity(entity: Checkpoint): CheckpointResource {
    return {
      id: entity.id,
      name: entity.name,
      coordinates: {
        x: entity.longitude,
        y: entity.latitude
      },
      order: entity.orderIndex,
      description: entity.description,
    };
  }

  toRequestFromEntity(entity: Checkpoint): CreateCheckpointResource {
    return {
      name: entity.name,
      x: entity.longitude,
      y: entity.latitude,
      order: entity.orderIndex,
      description: entity.description
    }
  }

  toEntitiesFromResponse(response: CheckpointsResponse): Checkpoint[] {
    return response.checkpoints.map((resource) => this.toEntityFromResource(resource));
  }
}
