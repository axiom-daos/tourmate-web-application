import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStorage } from '../../../iam/infrastructure/auth-storage';
import { reviewTouristId } from '../../application/review-access';

/**
 * Only authenticated tourists may open the create or edit form.
 */
export const reviewRoleGuard: CanActivateFn = () => {
  const router = inject(Router);

  if (reviewTouristId() !== null) {
    return true;
  }

  return AuthStorage.session()?.token
    ? router.createUrlTree(['/feedback-and-tour-reviews/reviews'])
    : router.createUrlTree(['/iam/sign-in']);
};
