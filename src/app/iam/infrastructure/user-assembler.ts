import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { SignUpCommand } from '../domain/model/auth.commands';
import { User } from '../domain/model/user.entity';
import { UserRole, parseUserRole } from '../domain/model/value-object/user-role';
import { SignUpRequest, UserResource, UsersResponse } from './user-response';

export class UserAssembler implements BaseAssembler<User, UserResource, UsersResponse> {
  private parseId(value: number | string, field: string): number {
    const id = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
      throw new Error(`Invalid identifier in field ${field}.`);
    }
    return id;
  }

  toEntityFromResource(resource: UserResource): User {
    const rawRoles = Array.isArray(resource.roles) ? resource.roles : [];
    const roles =
      rawRoles.length > 0 ? rawRoles.map((role) => parseUserRole(role)) : [UserRole.TOURIST];

    return new User({
      id: this.parseId(resource.id, 'id'),
      username: String(resource.username ?? '').trim(),
      roles,
    });
  }

  toResourceFromEntity(entity: User): UserResource {
    return {
      id: entity.id,
      username: entity.username,
      roles: [...entity.roles],
    };
  }

  toSignUpRequest(command: SignUpCommand): SignUpRequest {
    return {
      username: command.username.trim(),
      password: command.password,
      roles: command.roles.length > 0 ? [...command.roles] : [UserRole.TOURIST],
    };
  }

  toEntitiesFromResponse(response: UsersResponse): User[] {
    return response.users.map((resource) => this.toEntityFromResource(resource));
  }
}
