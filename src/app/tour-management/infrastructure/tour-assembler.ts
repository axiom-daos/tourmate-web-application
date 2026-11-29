import {BaseAssembler} from '../../shared/infrastructure/base-assembler';
import {Tour} from '../domain/model/tour.entity';
import {TourResource, ToursResponse} from './tour-response';
import {TourDetails} from '../domain/model/tour-details.entity';
import {Price} from '../domain/model/price.entity';
import { CheckpointAssembler } from './checkpoint-assembler';


export class TourAssembler implements BaseAssembler<Tour, TourResource, ToursResponse>{

    #checkpointAssembler = new CheckpointAssembler();

    toEntityFromResource(resource: TourResource): Tour {
      return new Tour({
        id: resource.id,
        agencyId: resource.agencyId,
        details: new TourDetails({
          title: resource.details.title,
          description: resource.details.description,
          duration: resource.details.duration,
          difficulty: resource.details.difficultyLevel,
          price: new Price({
            amount: resource.details.price.amount,
            currency: resource.details.price.currency
          })
        }),
        status: resource.status,
        checkpoints: (resource.checkpoints ?? []).map((c) =>
        this.#checkpointAssembler.toEntityFromResource(c),
      ),
      })
    }


  toResourceFromEntity(entity: Tour): TourResource {
    return {
      id: entity.id,
      agencyId: entity.agencyId,
      status: entity.status,
      details: {
        title: entity.details.title,
        description: entity.details.description,
        duration: entity.details.duration,
        difficultyLevel: entity.details.difficulty,
        price: {
          amount: entity.details.price.amount,
          currency: entity.details.price.currency
        }
      },
      checkpoints: entity.checkpoints.map(c =>
      this.#checkpointAssembler.toResourceFromEntity(c))
    }
  }


    toEntitiesFromResponse(response: ToursResponse): Tour[] {
        return response.tours.map(resource => this.toEntityFromResource(resource))
    }

}
