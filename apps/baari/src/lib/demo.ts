import type { QueueToken } from '@baari/core';

/**
 * Sample data for Phase 0 screen previews only. Removed once screens read from the backend
 * (Phase 2/3). Never import this from production code paths.
 */
export interface DemoToken extends QueueToken {
  name: string;
}

export const DEMO_CLINIC = {
  clinicName: 'Sharma Clinic',
  doctorName: 'Dr. A. Sharma',
  sessionName: 'Evening OPD',
  avgConsultMinutes: 7,
};

const names = [
  'Ramesh K.',
  'Sunita D.',
  'Aarav (child)',
  'Mohan',
  'Priya S.',
  'Imran A.',
  'Kavita R.',
  'Suresh P.',
  'Neha G.',
  'Arjun M.',
  'Fatima B.',
  'Vikram T.',
];

export function demoQueue(): DemoToken[] {
  return names.map((name, i) => {
    const tokenNo = 12 + i;
    const status: DemoToken['status'] =
      tokenNo < 15 ? 'done' : tokenNo === 15 ? 'called' : tokenNo === 18 ? 'booked' : 'arrived';
    return { id: `demo-${tokenNo}`, tokenNo, sortKey: tokenNo, status, name };
  });
}
