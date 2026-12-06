import { Badge } from '@baari/ui';
import { useT } from '@/lib/i18n';

/** Marks Phase 0 screens that show sample data, so nobody mistakes them for live data. */
export function PreviewBanner() {
  const t = useT();
  return <Badge tone="warning" label={t('common.demoData')} />;
}
