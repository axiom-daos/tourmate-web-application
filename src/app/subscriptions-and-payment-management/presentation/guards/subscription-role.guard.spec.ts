import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { UserRole } from '../../../iam/domain/model/value-object/user-role';
import { AuthStorage } from '../../../iam/infrastructure/auth-storage';
import {
  hasSubscriptionManagementAccess,
  subscriptionRoleGuard,
} from './subscription-role.guard';

describe('subscriptionRoleGuard', () => {
  afterEach(() => {
    AuthStorage.clear();
  });

  it('allows access in demo mode when no session is stored', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });

    const result = TestBed.runInInjectionContext(() =>
      subscriptionRoleGuard({} as never, {} as never),
    );
    expect(result).toBe(true);
  });

  it('allows access for ROLE_AGENCY_OWNER and ROLE_ADMIN', () => {
    expect(hasSubscriptionManagementAccess(['ROLE_AGENCY_OWNER'])).toBe(true);
    expect(hasSubscriptionManagementAccess(['ROLE_ADMIN'])).toBe(true);

    AuthStorage.save({
      id: 5,
      username: 'andes-agency',
      token: 'jwt-token',
      roles: [UserRole.AGENCY_OWNER],
    });

    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });

    const result = TestBed.runInInjectionContext(() =>
      subscriptionRoleGuard({} as never, {} as never),
    );
    expect(result).toBe(true);
  });

  it('redirects tourists (ROLE_USER) and guides (ROLE_TOUR_GUIDE) to /home', () => {
    expect(hasSubscriptionManagementAccess(['ROLE_USER'])).toBe(false);
    expect(hasSubscriptionManagementAccess(['ROLE_TOUR_GUIDE'])).toBe(false);

    AuthStorage.save({
      id: 8,
      username: 'tourist-user',
      token: 'jwt-token',
      roles: [UserRole.TOURIST],
    });

    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });

    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() =>
      subscriptionRoleGuard({} as never, {} as never),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/home');
  });
});
