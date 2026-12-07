/**
 * What each staff role may do. Mirrors private.can() in
 * supabase/migrations/20261212090100_hospital_core.sql; the database is the real check, this
 * only decides what the app shows.
 */
export const STAFF_ROLES = [
  'owner',
  'admin',
  'doctor',
  'nurse',
  'receptionist',
  'pharmacist',
  'lab_technician',
  'accountant',
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Roles an owner can invite or assign (everything except owner). */
export const INVITABLE_ROLES: readonly Exclude<StaffRole, 'owner'>[] = STAFF_ROLES.filter(
  (r): r is Exclude<StaffRole, 'owner'> => r !== 'owner',
);

export type Permission =
  | 'patients.read'
  | 'patients.write'
  | 'clinical.read'
  | 'clinical.write'
  | 'vitals.write'
  | 'billing'
  | 'pharmacy'
  | 'lab'
  | 'ipd'
  | 'reports'
  | 'setup';

const GRANTS: Record<Permission, readonly StaffRole[]> = {
  'patients.read': [
    'doctor',
    'receptionist',
    'nurse',
    'pharmacist',
    'lab_technician',
    'accountant',
  ],
  'patients.write': ['doctor', 'receptionist', 'nurse'],
  'clinical.read': ['doctor', 'nurse'],
  'clinical.write': ['doctor'],
  'vitals.write': ['doctor', 'nurse'],
  billing: ['receptionist', 'accountant'],
  pharmacy: ['pharmacist'],
  lab: ['lab_technician'],
  ipd: ['doctor', 'nurse', 'receptionist'],
  reports: ['accountant'],
  setup: [],
};

export function can(role: string | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === 'owner' || role === 'admin') return true;
  return (GRANTS[permission] as readonly string[]).includes(role);
}

/** Hospital modules shown in the app, and the permission that opens each one. */
export const MODULES = [
  { key: 'queue', permission: null },
  { key: 'emergency', permission: 'patients.read' },
  { key: 'appointments', permission: 'patients.read' },
  { key: 'patients', permission: 'patients.read' },
  { key: 'opd', permission: 'clinical.read' },
  { key: 'ipd', permission: 'ipd' },
  { key: 'ot', permission: 'ipd' },
  { key: 'billing', permission: 'billing' },
  { key: 'pharmacy', permission: 'pharmacy' },
  { key: 'lab', permission: 'lab' },
  { key: 'reports', permission: 'reports' },
  { key: 'roster', permission: null },
  { key: 'setup', permission: 'setup' },
] as const satisfies readonly { key: string; permission: Permission | null }[];
export type ModuleKey = (typeof MODULES)[number]['key'];

export function modulesFor(role: string | null | undefined): ModuleKey[] {
  return MODULES.filter((m) => {
    if (m.key === 'queue' || m.key === 'appointments' || m.key === 'emergency') {
      return can(role, 'patients.write') || can(role, 'clinical.read');
    }
    if (m.key === 'lab') return can(role, 'lab') || can(role, 'clinical.read');
    return m.permission ? can(role, m.permission) : true;
  }).map((m) => m.key);
}
