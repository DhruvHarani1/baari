/**
 * Design tokens (docs/PLAN.md §6.2): calm medical palette, large type, big touch targets.
 * Text/background pairs below meet WCAG AA contrast (4.5:1) for body text.
 */
export const colors = {
  primary: '#0F766E', // teal 700
  primaryPressed: '#115E59',
  primarySoft: '#CCFBF1',
  onPrimary: '#FFFFFF',

  background: '#FFFFFF',
  surface: '#F4F7F7',
  border: '#E2E8F0',

  text: '#0F172A',
  textMuted: '#475569',

  success: '#15803D', // your turn / arrived
  successSoft: '#DCFCE7',
  warning: '#B45309', // getting close / paused
  warningSoft: '#FEF3C7',
  danger: '#B91C1C', // errors only
  dangerSoft: '#FEE2E2',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Minimum 16px body text; display sizes are for the one big number on each screen. */
export const typography = {
  hero: { fontSize: 96, lineHeight: 104, fontWeight: '800' },
  display: { fontSize: 48, lineHeight: 56, fontWeight: '800' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
} as const;

/** Minimum touch target (Android guideline: 48dp). */
export const touchTarget = 48;

/** Content width on large web screens, so pages do not stretch across a desktop monitor. */
export const maxContentWidth = 560;
/** Wider layout for the receptionist desk view on a PC. */
export const maxDeskWidth = 1100;

export type TextVariant = keyof typeof typography;
export type ColorName = keyof typeof colors;
