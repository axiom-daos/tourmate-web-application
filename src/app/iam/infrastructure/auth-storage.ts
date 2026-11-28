import { signal } from '@angular/core';
import { AuthenticatedUser } from '../domain/model/auth.commands';

const AUTH_STORAGE_KEY = 'tourmate_auth_session';

function readStoredSession(): AuthenticatedUser | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthenticatedUser>;
    if (
      typeof parsed.id === 'number' &&
      parsed.id > 0 &&
      typeof parsed.username === 'string' &&
      typeof parsed.token === 'string' &&
      parsed.token.trim() !== ''
    ) {
      return {
        id: parsed.id,
        username: parsed.username,
        token: parsed.token,
        ...(Array.isArray(parsed.roles) ? { roles: parsed.roles } : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const sessionSignal = signal<AuthenticatedUser | null>(readStoredSession());

/**
 * Reactive, HttpClient-free persistence helper for the authenticated IAM session and JWT token.
 */
export const AuthStorage = {
  session: sessionSignal.asReadonly(),

  load(): AuthenticatedUser | null {
    return sessionSignal();
  },

  save(session: AuthenticatedUser): void {
    sessionSignal.set(session);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Ignore storage quota errors in restricted environments
      }
    }
  },

  clear(): void {
    sessionSignal.set(null);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // Ignore storage removal errors
      }
    }
  },
};
