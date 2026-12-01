import {BaseAssembler} from '../../shared/infrastructure/base-assembler';
import {TourSchedule} from '../domain/model/tour-schedule.entity';
import {TourScheduleResource, TourSchedulesResponse} from './tour-schedule-response';
import { ParticipantAssembler } from './participant-assembler';

export class TourScheduleAssembler implements BaseAssembler<TourSchedule, TourScheduleResource, TourSchedulesResponse>{

    #participantAssembler = new ParticipantAssembler()

    toEntityFromResource(resource: TourScheduleResource): TourSchedule {
        return new TourSchedule(
          {
            id: resource.id,
            tourId: resource.tourId,
            departureDateTime: resource.departureDateTime,
            maxCapacity: resource.maxCapacity,
            status: resource.status,
            participants: resource.participants.map(p => this.#participantAssembler.toEntityFromResource(p))
          }
        )
    }


    toResourceFromEntity(entity: TourSchedule): TourScheduleResource {
      return {
        id: entity.id,
        tourId: entity.tourId,
        departureDateTime: entity.departureDateTime,
        maxCapacity: entity.maxCapacity,
        status: entity.status,
        participants: []
      }
    }

    toEntitiesFromResponse(response: TourSchedulesResponse): TourSchedule[] {
      return response.tour_schedules.map(resource => this.toEntityFromResource(resource))
    }
}
