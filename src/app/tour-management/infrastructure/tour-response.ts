import {BaseResource, BaseResponse} from '../../shared/infrastructure/base-response';
import { CheckpointResource, CheckpointsResponse } from './checkpoint-response';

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
  },
  checkpoints: CheckpointResource[]
}


export interface ToursResponse extends BaseResponse {

  tours: TourResource[]
}
