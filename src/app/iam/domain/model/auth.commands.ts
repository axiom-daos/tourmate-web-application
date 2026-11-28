import { UserRole } from './value-object/user-role';

/**
 * Credentials payload to authenticate an existing IAM user (`POST /api/v1/tokens`).
 */
export interface SignInCommand {
  username: string;
  password: string;
}

/**
 * Registration payload to create a new IAM user (`POST /api/v1/users`).
 */
export interface SignUpCommand {
  username: string;
  password: string;
  roles: UserRole[];
}

/**
 * Authenticated session returned after token generation.
 */
export interface AuthenticatedUser {
  id: number;
  username: string;
  token: string;
  roles?: UserRole[];
}

/**
 * Payload to reset a specific user's password (`PUT /api/v1/users/reset-password`).
 */
export interface ResetPasswordCommand {
  username: string;
  newPassword: string;
}

/**
 * Response returned when resetting all existing users' passwords (`POST /api/v1/users/reset-all-passwords`).
 */
export interface ResetAllPasswordsResult {
  updatedUsersCount: number;
  message: string;
}
