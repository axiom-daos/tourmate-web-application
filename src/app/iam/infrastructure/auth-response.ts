import { BaseResource } from '../../shared/infrastructure/base-response';

export interface SignInRequest {
  username: string;
  password: string;
}

export interface AuthenticatedUserResource extends BaseResource {
  id: number;
  username: string;
  token: string;
}
