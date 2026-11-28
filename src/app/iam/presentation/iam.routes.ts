import { Routes } from '@angular/router';
import { ResetPassword } from './views/reset-password/reset-password';
import { SignIn } from './views/sign-in/sign-in';
import { SignUp } from './views/sign-up/sign-up';

export const iamRoutes: Routes = [
  { path: 'sign-in', component: SignIn, title: 'Tour Mate - Sign In' },
  { path: 'sign-up', component: SignUp, title: 'Tour Mate - Create Account' },
  { path: 'reset-password', component: ResetPassword, title: 'Tour Mate - Reset Password' },
  { path: '', redirectTo: 'sign-in', pathMatch: 'full' },
];
