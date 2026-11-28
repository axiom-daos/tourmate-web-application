import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { Role } from '../domain/model/role.entity';
import { parseUserRole } from '../domain/model/value-object/user-role';
import { RoleResource, RolesResponse } from './role-response';

export class RoleAssembler implements BaseAssembler<Role, RoleResource, RolesResponse> {
  toEntityFromResource(resource: RoleResource): Role {
    return new Role({
      id: Number(resource.id),
      name: parseUserRole(resource.name),
    });
  }

  toResourceFromEntity(entity: Role): RoleResource {
    return {
      id: entity.id,
      name: entity.name,
    };
  }

  toEntitiesFromResponse(response: RolesResponse): Role[] {
    return response.roles.map((resource) => this.toEntityFromResource(resource));
  }
}
