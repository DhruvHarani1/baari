import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { MessageKey } from '@baari/i18n';
import { Banner, Button, Screen } from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { LiveTokenCard } from '@/components/live-token-card';
import { Loading } from '@/components/loading';
import { api } from '@/lib/backend';
import { useT } from '@/lib/i18n';
import { tokenQueueId, tokenVersion, useLiveQueueQuery } from '@/lib/live-queue';
import { useTurnAlerts } from '@/lib/turn-alerts';

const DEFAULT_THRESHOLDS = [5, 3, 1];

/**
 * Public tracking page: app.baari.in/t/{code}, sent to walk-in patients by SMS/WhatsApp.
 * No login, no patient names (docs/PLAN.md §8.2). Live via the queue's broadcast + polling.
 */
export default function TrackToken() {
  const t = useT();
  const { code } = useLocalSearchParams<{ code: string }>();
  const query = useLiveQueueQuery({
    queryKey: ['public-token', code],
    queryFn: () => api.getPublicTokenStatus(code),
    queueId: tokenQueueId,
    version: tokenVersion,
  });
  const token = query.data;
  useTurnAlerts(token, DEFAULT_THRESHOLDS);

  if (query.isLoading) return <Loading />;
  const final = token && ['done', 'skipped', 'cancelled', 'no_show'].includes(token.status);

  return (
    <Screen>
      <Stack.Screen options={{ title: t('token.trackTitle') }} />
      <LanguageToggle />
      {!token ? <Banner tone="warning">{t('track.notFound')}</Banner> : null}
      {token && final ? (
        <Banner tone={token.status === 'done' ? 'success' : 'warning'}>
          {t(`token.final.${token.status}` as MessageKey)}
        </Banner>
      ) : null}
      {token && !final ? (
        <LiveTokenCard
          clinicName={token.clinic_name}
          doctorName={`${token.doctor_name} · ${token.session_name}`}
          nowServing={token.queue.current_token_no}
          myTokenNo={token.token_no}
          ahead={token.status === 'called' ? null : token.ahead}
          avgConsultMinutes={token.avg_consult_minutes}
          paused={token.queue.status === 'paused'}
        />
      ) : null}
      <Button label={t('track.getApp')} variant="ghost" onPress={() => router.push('/')} />
    </Screen>
  );
}
