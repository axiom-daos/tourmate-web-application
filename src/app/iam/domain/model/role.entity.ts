import { BaseEntity } from '../../../shared/domain/model/base-entity';
import { UserRole } from './value-object/user-role';

/**
 * Domain entity representing a system role in the IAM bounded context.
 */
export class Role implements BaseEntity {
  #id: number;
  #name: UserRole;

  constructor(role: { id: number; name: UserRole }) {
    this.#id = Number(role.id);
    this.#name = role.name;
  }

  get id(): number {
    return this.#id;
  }

  set id(value: number) {
    this.#id = value;
  }

  get name(): UserRole {
    return this.#name;
  }

  set name(value: UserRole) {
    this.#name = value;
  }
}
