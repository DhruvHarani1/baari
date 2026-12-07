import type { ModuleKey } from '@baari/core';

/** Route and icon of each hospital module. */
export const MODULE_ROUTES: Record<ModuleKey, { href: string; icon: string }> = {
  queue: { href: '/queue', icon: '🎫' },
  patients: { href: '/patients', icon: '🧑‍🤝‍🧑' },
  opd: { href: '/opd', icon: '🩺' },
  ipd: { href: '/ipd', icon: '🛏️' },
  billing: { href: '/bills', icon: '🧾' },
  pharmacy: { href: '/pharmacy', icon: '💊' },
  lab: { href: '/lab', icon: '🧪' },
  reports: { href: '/collections', icon: '📊' },
  setup: { href: '/setup', icon: '⚙️' },
};
