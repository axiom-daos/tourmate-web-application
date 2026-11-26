import {BaseResource, BaseResponse} from '../../shared/infrastructure/base-response';

export interface TourResource extends BaseResource {

  id: number,
  agencyId: number,
  status: string,
  details: {
    title: string,
    description: string,
    duration: string,
    difficultyLevel: string,
    price: {
      amount: number,
      currency: string
    }
  }
}


export interface ToursResponse extends BaseResponse {

  tours: TourResource[]
}
