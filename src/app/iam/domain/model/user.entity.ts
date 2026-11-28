import { BaseEntity } from '../../../shared/domain/model/base-entity';
import { UserRole } from './value-object/user-role';

/**
 * User aggregate root in the IAM bounded context.
 * Mirrors backend UserResource (`id`, `username`, `roles`).
 */
export class User implements BaseEntity {
  #id: number;
  #username: string;
  #roles: UserRole[];

  constructor(user: {
    id: number;
    username: string;
    roles?: UserRole[];
    role?: UserRole;
  }) {
    this.#id = Number(user.id);
    this.#username = user.username.trim();
    const resolvedRoles =
      user.roles && user.roles.length > 0
        ? Array.from(new Set(user.roles))
        : user.role
          ? [user.role]
          : [UserRole.TOURIST];
    this.#roles = resolvedRoles;
  }

  get id(): number {
    return this.#id;
  }

  set id(value: number) {
    this.#id = Number(value);
  }

  get username(): string {
    return this.#username;
  }

  set username(value: string) {
    this.#username = value.trim();
  }

  get roles(): UserRole[] {
    return [...this.#roles];
  }

  set roles(value: UserRole[]) {
    this.#roles = value.length > 0 ? Array.from(new Set(value)) : [UserRole.TOURIST];
  }

  /**
   * Returns the primary role assigned to this user.
   */
  get role(): UserRole {
    return this.#roles[0] ?? UserRole.TOURIST;
  }

  set role(value: UserRole) {
    this.#roles = [value];
  }

  hasRole(role: UserRole): boolean {
    return this.#roles.includes(role);
  }
}
