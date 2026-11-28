import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

export interface UserResource extends BaseResource {
  id: number;
  username: string;
  roles: string[];
}

export interface SignUpRequest {
  username: string;
  password: string;
  roles: string[];
}

export interface UsersResponse extends BaseResponse {
  users: UserResource[];
}
