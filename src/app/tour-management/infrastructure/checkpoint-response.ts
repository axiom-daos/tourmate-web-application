import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

export interface CheckpointResource extends BaseResource {
  id: number,
  name: string,
  coordinates: {
    x: number,
    y: number
  }
  order: number
  description: string
}

export interface CreateCheckpointResource {
  name: string,
  x: number,
  y: number,
  order: number,
  description: string
}

export interface CheckpointsResponse extends BaseResponse {
  checkpoints: CheckpointResource[];
}
