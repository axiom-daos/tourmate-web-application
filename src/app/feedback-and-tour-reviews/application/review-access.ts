import { computed } from '@angular/core';
import { UserRole } from '../../iam/domain/model/value-object/user-role';
import { AuthStorage } from '../../iam/infrastructure/auth-storage';

/**
 * Determines the authenticated tourist's access to review operations.
 */
export const reviewTouristId = computed(() => {
  const session = AuthStorage.session();

  return session?.token &&
    session.roles?.includes(UserRole.TOURIST) &&
    Number.isSafeInteger(session.id) &&
    session.id > 0
    ? session.id
    : null;
});

/**
 * Determines whether the authenticated tourist owns the review.
 */
export function canManageReview(userId: number): boolean {
  return reviewTouristId() === userId;
}
