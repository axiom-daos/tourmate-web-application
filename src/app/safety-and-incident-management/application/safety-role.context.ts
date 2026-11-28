import { HttpHeaders } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import {
  SAFETY_ROLE_CAPABILITIES,
  SafetyRoleCapabilities,
  SafetyRoleName,
} from '../domain/model/safety-role.types';
import { environment } from '../../../environments/environment';

const ROLE_STORAGE_KEY = 'tourmate_active_role';
const USER_ID_STORAGE_KEY = 'tourmate_user_id';
const TOKEN_STORAGE_KEY = 'token';

const ROLE_PRIORITY: Record<SafetyRoleName, number> = {
  ROLE_ADMIN: 400,
  ROLE_AGENCY_OWNER: 300,
  ROLE_TOUR_GUIDE: 200,
  ROLE_USER: 100,
};

@Injectable({
  providedIn: 'root',
})
export class SafetyRoleContext {
  private readonly _role = signal<SafetyRoleName>(this.resolveInitialRole());
  private readonly _userId = signal<number | null>(this.resolveInitialUserId());

  readonly role = this._role.asReadonly();
  readonly userId = this._userId.asReadonly();

  readonly capabilities = computed<SafetyRoleCapabilities>(
    () => SAFETY_ROLE_CAPABILITIES[this._role()],
  );

  readonly isAdmin = computed(() => this._role() === 'ROLE_ADMIN');
  readonly isAgencyOwner = computed(() => this._role() === 'ROLE_AGENCY_OWNER');
  readonly isTourGuide = computed(() => this._role() === 'ROLE_TOUR_GUIDE');
  readonly isStandardUser = computed(() => this._role() === 'ROLE_USER');

  readonly canManageAlerts = computed(() => this.capabilities().canManageAlerts);
  readonly canExportCsv = computed(() => this.capabilities().canExportCsv);
  readonly canDeleteIncident = computed(() => this.capabilities().canDeleteIncident);
  readonly canViewMonitoringSummary = computed(() => this.capabilities().canViewMonitoringSummary);

  /** Passes the fallback actor to the backend when development requests have no JWT. */
  requestHeaders(): HttpHeaders {
    const hasJwt = this.hasJwt();
    if (environment.production || hasJwt) return new HttpHeaders();

    let headers = new HttpHeaders({ 'X-Safety-Role': this._role() });
    const userId = this._userId();
    if (userId !== null) {
      headers = headers.set('X-Safety-User-Id', String(userId));
    }
    return headers;
  }

  private hasJwt(): boolean {
    try {
      return Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  setRole(role: SafetyRoleName): void {
    this._role.set(role);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, role);
    } catch {}
  }

  setUserId(userId: number | null): void {
    this._userId.set(userId);
    try {
      if (userId && userId > 0) {
        localStorage.setItem(USER_ID_STORAGE_KEY, String(userId));
      } else {
        localStorage.removeItem(USER_ID_STORAGE_KEY);
      }
    } catch {}
  }

  private resolveInitialRole(): SafetyRoleName {
    try {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token) {
        const fromJwt = this.extractRoleFromJwt(token);
        if (fromJwt) {
          return fromJwt;
        }
      }

      const parsedStored = this.normalizeRole(localStorage.getItem(ROLE_STORAGE_KEY));
      if (parsedStored) return parsedStored;
    } catch {}
    return 'ROLE_ADMIN';
  }

  private resolveInitialUserId(): number | null {
    try {
      const raw = localStorage.getItem(USER_ID_STORAGE_KEY);
      if (raw) {
        const num = Number(raw);
        if (Number.isFinite(num) && num > 0) {
          return num;
        }
      }
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token) {
        const fromJwt = this.extractUserIdFromJwt(token);
        if (fromJwt !== null) return fromJwt;
      }
    } catch {}
    return null;
  }

  private extractUserIdFromJwt(token: string): number | null {
    try {
      const payload = this.decodeJwtPayload(token);
      for (const claim of ['userId', 'user_id', 'userID', 'id', 'uid', 'sub']) {
        const value = Number(payload[claim]);
        if (Number.isInteger(value) && value > 0) return value;
      }
    } catch {
      return null;
    }
    return null;
  }

  private extractRoleFromJwt(token: string): SafetyRoleName | null {
    try {
      const payload = this.decodeJwtPayload(token);

      const candidates: string[] = [];
      const rawRoles = payload['roles'] ?? payload['authorities'] ?? payload['role'];
      if (Array.isArray(rawRoles)) {
        for (const item of rawRoles) {
          if (typeof item === 'string') {
            candidates.push(item);
          } else if (item && typeof item === 'object' && 'authority' in item) {
            candidates.push(String((item as { authority: unknown }).authority));
          }
        }
      } else if (typeof rawRoles === 'string') {
        candidates.push(rawRoles);
      }

      const validRoles = candidates
        .map((c) => this.normalizeRole(c))
        .filter((r): r is SafetyRoleName => r !== null);

      if (validRoles.length === 0) {
        return null;
      }

      validRoles.sort((a, b) => ROLE_PRIORITY[b] - ROLE_PRIORITY[a]);
      return validRoles[0];
    } catch {
      return null;
    }
  }

  private decodeJwtPayload(token: string): Record<string, unknown> {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Invalid JWT format.');
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payloadJson = atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '='));
    const payload: unknown = JSON.parse(payloadJson);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Invalid JWT payload.');
    }
    return payload as Record<string, unknown>;
  }

  private normalizeRole(raw: string | null | undefined): SafetyRoleName | null {
    if (!raw) {
      return null;
    }
    let normalized = raw.trim().toUpperCase();
    if (!normalized.startsWith('ROLE_')) {
      normalized = `ROLE_${normalized}`;
    }
    if (
      normalized === 'ROLE_ADMIN' ||
      normalized === 'ROLE_AGENCY_OWNER' ||
      normalized === 'ROLE_TOUR_GUIDE' ||
      normalized === 'ROLE_USER'
    ) {
      return normalized;
    }
    return null;
  }
}
