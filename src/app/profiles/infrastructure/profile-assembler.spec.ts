import { describe, expect, it } from 'vitest';
import { Profile } from '../domain/model/profile.entity';
import { ProfileAssembler } from './profile-assembler';

describe('ProfileAssembler', () => {
  const assembler = new ProfileAssembler();

  it('normalizes email casing and trims names when mapping a resource', () => {
    const profile = assembler.toEntityFromResource({
      id: 8,
      firstName: '  Lucia ',
      lastName: ' Quispe  ',
      email: ' LUCIA@example.com ',
      userId: 3,
    });

    expect(profile.id).toBe(8);
    expect(profile.firstName).toBe('Lucia');
    expect(profile.lastName).toBe('Quispe');
    expect(profile.fullName).toBe('Lucia Quispe');
    expect(profile.email).toBe('lucia@example.com');
    expect(profile.userId).toBe(3);
  });

  it('preserves the userId association when it differs from the profile identifier', () => {
    const profile = assembler.toEntityFromResource({
      id: 80,
      userId: '8',
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
    });

    expect(profile.id).toBe(80);
    expect(profile.userId).toBe(8);
  });

  it('builds create and update payloads matching backend REST contracts', () => {
    const entity = new Profile({
      id: 8,
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 4,
    });

    expect(assembler.toCreateRequest(entity)).toEqual({
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
      userId: 4,
    });
    expect(assembler.toUpdateRequest(entity)).toEqual({
      firstName: 'Lucia',
      lastName: 'Quispe',
      email: 'lucia@example.com',
    });
  });

  it('rejects invalid identifiers', () => {
    expect(() =>
      assembler.toEntityFromResource({
        id: 8,
        firstName: 'Lucia',
        lastName: 'Quispe',
        email: 'lucia@example.com',
        userId: 0,
      }),
    ).toThrow('Invalid identifier in field userId.');
  });
});
