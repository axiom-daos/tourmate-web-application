import {BaseResource, BaseResponse} from '../../shared/infrastructure/base-response';

export interface TourScheduleResource extends BaseResource {

  id: number,
  status: string,
  tourId: number,
  departureDateTime: string
  maxCapacity: number,
  participants: {
    userId: number,
    joinedAt: Date
  }[]
}


export interface TourSchedulesResponse extends BaseResponse {

  tour_schedules: TourScheduleResource[]
}
