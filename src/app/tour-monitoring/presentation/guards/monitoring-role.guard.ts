import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStorage } from '../../../iam/infrastructure/auth-storage';
import { MonitoringRole } from '../../domain/model/tour-execution.models';

/**
 * Route guard factory enforcing role access for TourMonitoring role views (`GUIDE`, `TOURIST`, `ADMIN`).
 *
 * <p>When an explicit role set is stored in the active IAM session, verifies that the user holds one
 * of the allowed roles; otherwise allows navigation so role-specific views can also be inspected in
 * development/demo mode with role headers.</p>
 */
export function monitoringRoleGuard(allowedRoles: MonitoringRole[]): CanActivateFn {
  return () => {
    const router = inject(Router);
    const session = AuthStorage.load();
    if (!session?.roles?.length) {
      return true;
    }

    const normalized = session.roles.map((r) => String(r).toUpperCase());
    const hasAccess = allowedRoles.some((role) => {
      if (role === 'ADMIN') {
        return normalized.includes('ROLE_ADMIN') || normalized.includes('ADMIN');
      }
      if (role === 'GUIDE') {
        return (
          normalized.includes('ROLE_TOUR_GUIDE') ||
          normalized.includes('ROLE_GUIDE') ||
          normalized.includes('GUIDE')
        );
      }
      if (role === 'TOURIST') {
        return (
          normalized.includes('ROLE_USER') ||
          normalized.includes('ROLE_TOURIST') ||
          normalized.includes('TOURIST')
        );
      }
      return false;
    });

    return hasAccess ? true : router.createUrlTree(['/home']);
  };
}
