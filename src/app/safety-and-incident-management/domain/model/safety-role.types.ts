export type SafetyRoleName = 'ROLE_ADMIN' | 'ROLE_AGENCY_OWNER' | 'ROLE_TOUR_GUIDE' | 'ROLE_USER';

export interface SafetyRoleCapabilities {
  role: SafetyRoleName;
  label: string;
  canViewAllRecords: boolean;
  canCreateIncident: boolean;
  canEditIncident: boolean;
  canDeleteIncident: boolean;
  canManageAlerts: boolean;
  canExportCsv: boolean;
  canViewMonitoringSummary: boolean;
}

export const SAFETY_ROLE_CAPABILITIES: Record<SafetyRoleName, SafetyRoleCapabilities> = {
  ROLE_ADMIN: {
    role: 'ROLE_ADMIN',
    label: 'Administrador',
    canViewAllRecords: true,
    canCreateIncident: true,
    canEditIncident: true,
    canDeleteIncident: true,
    canManageAlerts: true,
    canExportCsv: true,
    canViewMonitoringSummary: true,
  },
  ROLE_AGENCY_OWNER: {
    role: 'ROLE_AGENCY_OWNER',
    label: 'Dueño de Agencia',
    canViewAllRecords: true,
    canCreateIncident: true,
    canEditIncident: true,
    canDeleteIncident: true,
    canManageAlerts: true,
    canExportCsv: true,
    canViewMonitoringSummary: true,
  },
  ROLE_TOUR_GUIDE: {
    role: 'ROLE_TOUR_GUIDE',
    label: 'Guía de Expedición',
    canViewAllRecords: true,
    canCreateIncident: true,
    canEditIncident: true,
    canDeleteIncident: true,
    canManageAlerts: true,
    canExportCsv: true,
    canViewMonitoringSummary: true,
  },
  ROLE_USER: {
    role: 'ROLE_USER',
    label: 'Turista / Usuario',
    canViewAllRecords: false,
    canCreateIncident: true,
    canEditIncident: true,
    canDeleteIncident: false,
    canManageAlerts: false,
    canExportCsv: false,
    canViewMonitoringSummary: false,
  },
};
