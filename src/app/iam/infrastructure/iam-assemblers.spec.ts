import { Agency } from '../domain/model/agency.entity';
import { Role } from '../domain/model/role.entity';
import { TourGuide } from '../domain/model/tour-guide.entity';
import { User } from '../domain/model/user.entity';
import { UserRole } from '../domain/model/value-object/user-role';
import { AgencyAssembler } from './agency-assembler';
import { RoleAssembler } from './role-assembler';
import { TourGuideAssembler } from './tour-guide-assembler';
import { UserAssembler } from './user-assembler';

describe('IAM assemblers', () => {
  it('maps a backend user resource without exposing server-managed credentials', () => {
    const assembler = new UserAssembler();
    const serverUser = {
      id: 4,
      username: 'alex.ramos',
      roles: ['ROLE_TOUR_GUIDE'],
      password: 'server-managed-secret',
    };
    const user = assembler.toEntityFromResource(serverUser);
    const resource = assembler.toResourceFromEntity(user);

    expect(user).toBeInstanceOf(User);
    expect(user.username).toBe('alex.ramos');
    expect(user.roles).toEqual([UserRole.GUIDE]);
    expect(user.role).toBe(UserRole.GUIDE);
    expect(resource).toEqual({
      id: 4,
      username: 'alex.ramos',
      roles: ['ROLE_TOUR_GUIDE'],
    });
    expect('password' in resource).toBe(false);
  });

  it.each([
    ['ROLE_ADMIN', UserRole.ADMIN],
    ['ROLE_AGENCY_OWNER', UserRole.AGENCY_OWNER],
    ['ROLE_TOUR_GUIDE', UserRole.GUIDE],
    ['ROLE_USER', UserRole.TOURIST],
    ['ADMIN', UserRole.ADMIN],
    ['AGENCY_OWNER', UserRole.AGENCY_OWNER],
    ['GUIDE', UserRole.GUIDE],
    ['TOURIST', UserRole.TOURIST],
  ])('normalizes the IAM role %s', (apiRole, expectedRole) => {
    const user = new UserAssembler().toEntityFromResource({
      id: 9,
      username: 'traveler.one',
      roles: [apiRole],
    });

    expect(user.role).toBe(expectedRole);
  });

  it('builds a sign-up request matching backend SignUpResource', () => {
    const payload = new UserAssembler().toSignUpRequest({
      username: '  john.doe ',
      password: 'SecurePass123!',
      roles: [UserRole.TOURIST],
    });

    expect(payload).toEqual({
      username: 'john.doe',
      password: 'SecurePass123!',
      roles: ['ROLE_USER'],
    });
  });

  it('maps role resources in both directions', () => {
    const assembler = new RoleAssembler();
    const role = assembler.toEntityFromResource({ id: 1, name: 'ROLE_ADMIN' });

    expect(role).toBeInstanceOf(Role);
    expect(role.name).toBe(UserRole.ADMIN);
    expect(assembler.toResourceFromEntity(role)).toEqual({ id: 1, name: 'ROLE_ADMIN' });
  });

  it('maps agency details in both directions', () => {
    const assembler = new AgencyAssembler();
    const agency = new Agency({
      id: 2,
      ownerId: 7,
      businessName: 'Highland Trails',
      description: 'Guided treks',
      phone: '+51 987 000 111',
      contactEmail: 'hello@example.com',
      website: 'https://example.com',
      address: 'Cusco',
    });

    expect(assembler.toEntityFromResource(assembler.toResourceFromEntity(agency))).toEqual(agency);
  });

  it('copies tour-guide languages when mapping API data', () => {
    const assembler = new TourGuideAssembler();
    const languages = ['Spanish', 'Quechua'];
    const guide = assembler.toEntityFromResource({
      id: 3,
      userId: '8',
      agencyId: '2',
      languages,
      phoneNumber: '+51 981 000 222',
    });
    languages.push('English');

    expect(guide).toBeInstanceOf(TourGuide);
    expect(guide.userId).toBe(8);
    expect(guide.agencyId).toBe(2);
    expect(guide.languages).toEqual(['Spanish', 'Quechua']);
    expect(assembler.toResourceFromEntity(guide).languages).toEqual(['Spanish', 'Quechua']);
  });
});
