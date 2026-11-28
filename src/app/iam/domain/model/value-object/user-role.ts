export enum UserRole {
  ADMIN = 'ROLE_ADMIN',
  AGENCY_OWNER = 'ROLE_AGENCY_OWNER',
  GUIDE = 'ROLE_TOUR_GUIDE',
  TOURIST = 'ROLE_USER',
}

export function parseUserRole(role: string): UserRole {
  switch (role?.trim()) {
    case UserRole.ADMIN:
    case 'ADMIN':
      return UserRole.ADMIN;
    case UserRole.AGENCY_OWNER:
    case 'AGENCY_OWNER':
      return UserRole.AGENCY_OWNER;
    case UserRole.GUIDE:
    case 'TOUR_GUIDE':
    case 'GUIDE':
    case 'ROLE_INSTRUCTOR':
      return UserRole.GUIDE;
    case UserRole.TOURIST:
    case 'USER':
    case 'TOURIST':
      return UserRole.TOURIST;
    default:
      throw new Error(`Unsupported user role: ${role}`);
  }
}
