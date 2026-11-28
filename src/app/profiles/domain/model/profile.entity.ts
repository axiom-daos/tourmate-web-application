import { BaseEntity } from '../../../shared/domain/model/base-entity';

/**
 * Profile aggregate root in the Profiles bounded context.
 * Mirrors backend ProfileResource (`id`, `firstName`, `lastName`, `email`, `userId`).
 */
export class Profile implements BaseEntity {
  #id: number;
  #firstName: string;
  #lastName: string;
  #email: string;
  #userId: number;

  constructor(profile: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    userId: number | string;
  }) {
    this.#id = Number(profile.id);
    this.#firstName = profile.firstName.trim();
    this.#lastName = profile.lastName.trim();
    this.#email = profile.email.trim().toLowerCase();
    this.#userId = Number(profile.userId);
  }

  get id(): number {
    return this.#id;
  }

  set id(value: number) {
    this.#id = Number(value);
  }

  get firstName(): string {
    return this.#firstName;
  }

  set firstName(value: string) {
    this.#firstName = value.trim();
  }

  get lastName(): string {
    return this.#lastName;
  }

  set lastName(value: string) {
    this.#lastName = value.trim();
  }

  get email(): string {
    return this.#email;
  }

  set email(value: string) {
    this.#email = value.trim().toLowerCase();
  }

  get userId(): number {
    return this.#userId;
  }

  set userId(value: number) {
    this.#userId = Number(value);
  }

  get fullName(): string {
    return `${this.#firstName} ${this.#lastName}`.trim();
  }
}
