import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { SafetyRoleContext } from './safety-role.context';

describe('SafetyRoleContext', () => {
  beforeEach(() => {
    localStorage.removeItem('tourmate_active_role');
    localStorage.removeItem('tourmate_user_id');
    localStorage.removeItem('token');
    TestBed.configureTestingModule({ providers: [SafetyRoleContext] });
  });

  it('uses the development administrator role when no token or role is configured', () => {
    expect(TestBed.inject(SafetyRoleContext).role()).toBe('ROLE_ADMIN');
  });

  it('uses the stored role when no JWT role is available', () => {
    localStorage.setItem('tourmate_active_role', 'tour_guide');
    const context = TestBed.inject(SafetyRoleContext);
    expect(context.role()).toBe('ROLE_TOUR_GUIDE');
    expect(context.requestHeaders().get('X-Safety-Role')).toBe(
      environment.production ? null : 'ROLE_TOUR_GUIDE',
    );
  });

  it('uses the JWT role and user ID ahead of stale role settings', () => {
    const payload = btoa(JSON.stringify({ authorities: ['ROLE_USER'], userId: 42 }))
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    localStorage.setItem('token', `header.${payload}.signature`);
    localStorage.setItem('tourmate_active_role', 'ROLE_ADMIN');

    const context = TestBed.inject(SafetyRoleContext);
    expect(context.role()).toBe('ROLE_USER');
    expect(context.userId()).toBe(42);
    expect(context.requestHeaders().get('X-Safety-Role')).toBeNull();
    expect(context.requestHeaders().get('X-Safety-User-Id')).toBeNull();
  });
});
