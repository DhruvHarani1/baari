import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Banner, Button } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useT } from '@/lib/i18n';
import { daysUntil } from '@/lib/money';

/** Owner-only reminder on the queue screen: trial ending soon, or plan not active. */
export function SubscriptionBanner() {
  const t = useT();
  const { activeClinic } = useAuth();
  const orgId = activeClinic?.organizationId;
  const billing = useQuery({
    queryKey: ['billing', orgId],
    enabled: !!orgId && activeClinic?.role === 'owner',
    queryFn: () => api.getBilling(orgId!),
    staleTime: 10 * 60_000,
  });
  const b = billing.data;
  if (!b) return null;
  const overridden = !!b.override_until && new Date(b.override_until) > new Date();
  const trialDays = b.status === 'trialing' && b.trial_ends_at ? daysUntil(b.trial_ends_at) : null;

  if (!b.ok) {
    return (
      <>
        <Banner tone="danger">{t('billing.banner.inactive')}</Banner>
        <Button label={t('billing.banner.action')} onPress={() => router.push('/billing')} />
      </>
    );
  }
  if (!overridden && trialDays !== null && trialDays <= 7) {
    return (
      <>
        <Banner tone="warning">{t('billing.banner.trialEnds', { days: trialDays })}</Banner>
        <Button
          label={t('billing.banner.action')}
          variant="secondary"
          onPress={() => router.push('/billing')}
        />
      </>
    );
  }
  return null;
}
