import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

export interface RoleResource extends BaseResource {
  id: number;
  name: string;
}

export interface RolesResponse extends BaseResponse {
  roles: RoleResource[];
}
