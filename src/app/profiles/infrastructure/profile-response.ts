import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

export interface ProfileResource extends BaseResource {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  userId: number | string;
}

export interface CreateProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
  userId: number;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
}

export interface ProfilesResponse extends BaseResponse {
  profiles: ProfileResource[];
}
