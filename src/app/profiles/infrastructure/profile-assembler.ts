import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { Profile } from '../domain/model/profile.entity';
import {
  CreateProfileRequest,
  ProfileResource,
  ProfilesResponse,
  UpdateProfileRequest,
} from './profile-response';

export class ProfileAssembler implements BaseAssembler<Profile, ProfileResource, ProfilesResponse> {
  private parseId(value: number | string, field: string): number {
    const id = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
      throw new Error(`Invalid identifier in field ${field}.`);
    }
    return id;
  }

  toEntityFromResource(resource: ProfileResource): Profile {
    return new Profile({
      id: this.parseId(resource.id, 'id'),
      firstName: String(resource.firstName ?? ''),
      lastName: String(resource.lastName ?? ''),
      email: String(resource.email ?? ''),
      userId: this.parseId(resource.userId, 'userId'),
    });
  }

  toResourceFromEntity(entity: Profile): ProfileResource {
    return {
      id: entity.id,
      firstName: entity.firstName,
      lastName: entity.lastName,
      email: entity.email,
      userId: entity.userId,
    };
  }

  toCreateRequest(entity: Profile): CreateProfileRequest {
    return {
      firstName: entity.firstName,
      lastName: entity.lastName,
      email: entity.email,
      userId: entity.userId,
    };
  }

  toUpdateRequest(entity: Profile): UpdateProfileRequest {
    return {
      firstName: entity.firstName,
      lastName: entity.lastName,
      email: entity.email,
    };
  }

  toEntitiesFromResponse(response: ProfilesResponse): Profile[] {
    return response.profiles.map((resource) => this.toEntityFromResource(resource));
  }
}
