import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStorage } from '../../../iam/infrastructure/auth-storage';

const ALLOWED_SUBSCRIPTION_ROLES = new Set([
  'ROLE_AGENCY_OWNER',
  'AGENCY_OWNER',
  'ROLE_ADMIN',
  'ADMIN',
]);

/**
 * Determines whether the given role list is authorized to manage agency subscriptions and payments.
 *
 * <p>When no explicit roles are present (unauthenticated demo/development mode), access is allowed
 * so the workspace can still be inspected without signing in first.</p>
 */
export function hasSubscriptionManagementAccess(roles?: readonly string[] | null): boolean {
  if (!roles || roles.length === 0) {
    return true;
  }
  return roles.some((role) => ALLOWED_SUBSCRIPTION_ROLES.has(String(role).trim().toUpperCase()));
}

/**
 * Route guard restricting Subscriptions & Payments views to Agency Owners and Administrators.
 */
export const subscriptionRoleGuard: CanActivateFn = () => {
  const router = inject(Router);
  const session = AuthStorage.load();
  return hasSubscriptionManagementAccess(session?.roles)
    ? true
    : router.createUrlTree(['/home']);
};
