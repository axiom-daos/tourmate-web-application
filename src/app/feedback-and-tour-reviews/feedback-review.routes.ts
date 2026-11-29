import { Routes } from '@angular/router';

import { ReviewList } from './presentation/views/review-list/review-list';
import { ReviewForm } from './presentation/views/review-form/review-form';
import { reviewRoleGuard } from './presentation/guards/review-role.guard';

/**
 * Route tree for the Feedback and Tour Reviews bounded context.
 */
export const FEEDBACK_REVIEW_ROUTES: Routes = [
  {
    path: 'reviews',
    component: ReviewList,
  },
  {
    path: 'reviews/new',
    component: ReviewForm,
    canActivate: [reviewRoleGuard],
  },
  {
    path: 'reviews/edit/:id',
    component: ReviewForm,
    canActivate: [reviewRoleGuard],
  },
  {
    path: '',
    redirectTo: 'reviews',
    pathMatch: 'full',
  },
];
