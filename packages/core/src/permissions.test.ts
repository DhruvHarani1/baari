import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { can, INVITABLE_ROLES, modulesFor, type Permission } from './permissions';

describe('can', () => {
  it('lets owners and admins do everything', () => {
    expect(can('owner', 'setup')).toBe(true);
    expect(can('admin', 'pharmacy')).toBe(true);
  });

  it('keeps clinical notes to doctors and nurses', () => {
    expect(can('doctor', 'clinical.write')).toBe(true);
    expect(can('nurse', 'clinical.write')).toBe(false);
    expect(can('nurse', 'clinical.read')).toBe(true);
    expect(can('receptionist', 'clinical.read')).toBe(false);
    expect(can('pharmacist', 'clinical.read')).toBe(false);
  });

  it('refuses unknown roles', () => {
    expect(can(undefined, 'patients.read')).toBe(false);
    expect(can('janitor', 'patients.read')).toBe(false);
  });

  it('matches the database permission map', () => {
    const sql = readFileSync(
      join(__dirname, '../../../supabase/migrations/20261212090100_hospital_core.sql'),
      'utf8',
    );
    const body = sql.slice(sql.indexOf('create function private.can('));
    for (const m of body.matchAll(/when '([a-z.]+)' then\s+array\[([^\]]*)\]/g)) {
      const perm = m[1] as Permission;
      const roles = [...m[2]!.matchAll(/'(\w+)'/g)].map((r) => r[1]);
      for (const role of [
        'doctor',
        'nurse',
        'receptionist',
        'pharmacist',
        'lab_technician',
        'accountant',
      ]) {
        expect(can(role, perm), `${role} ${perm}`).toBe(roles.includes(role));
      }
    }
  });
});

describe('modulesFor', () => {
  it('shows each role its work', () => {
    expect(modulesFor('pharmacist')).toEqual(['patients', 'pharmacy', 'roster']);
    expect(modulesFor('lab_technician')).toEqual(['patients', 'lab', 'roster']);
    expect(modulesFor('receptionist')).toEqual([
      'queue',
      'emergency',
      'appointments',
      'patients',
      'ipd',
      'ot',
      'billing',
      'roster',
    ]);
    expect(modulesFor('owner')).toContain('setup');
  });

  it('never offers owner as an invitable role', () => {
    expect(INVITABLE_ROLES).not.toContain('owner');
  });
});
