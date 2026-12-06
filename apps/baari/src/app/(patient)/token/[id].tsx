import { useState } from 'react';
import { Platform } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import type { MyTokenView } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ChipGroup, Screen, TextField } from '@baari/ui';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { LiveTokenCard } from '@/components/live-token-card';
import { Loading } from '@/components/loading';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { trackingLink } from '@/lib/links';
import { tokenQueueId, tokenVersion, useLiveQueueQuery } from '@/lib/live-queue';
import { shareText } from '@/lib/share';
import { browserAlertsState, requestBrowserAlerts, useTurnAlerts } from '@/lib/turn-alerts';

const THRESHOLD_CHOICES = [10, 5, 3, 1] as const;
const FINAL = ['done', 'skipped', 'cancelled', 'no_show'] as const;

/** The patient's main screen (docs/PLAN.md §6.3 item 5): live number, people ahead, estimate. */
export default function TokenScreen() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [deskCode, setDeskCode] = useState('');
  const [alerts, setAlerts] = useState(browserAlertsState);

  const query = useLiveQueueQuery({
    queryKey: ['my-token', id],
    queryFn: () => api.getMyToken(id),
    queueId: tokenQueueId,
    version: tokenVersion,
  });
  const token = query.data;
  useTurnAlerts(token, token?.notify_thresholds ?? []);

  function update(next: MyTokenView) {
    queryClient.setQueryData(['my-token', id], next);
    void queryClient.invalidateQueries({ queryKey: ['my-tokens'] });
  }

  async function run(action: () => Promise<MyTokenView | null | void>) {
    setBusy(true);
    setError(null);
    try {
      const next = await action();
      if (next) update(next);
      else await query.refetch();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (query.isLoading) return <Loading />;
  if (!token) {
    return (
      <Screen>
        <Banner tone="warning">{t('token.notFound')}</Banner>
        <Button
          label={t('token.backHome')}
          variant="ghost"
          onPress={() => router.replace('/home')}
        />
      </Screen>
    );
  }

  const waiting = token.status === 'booked' || token.status === 'arrived';
  const final = (FINAL as readonly string[]).includes(token.status);
  const queueClosed = token.queue.status === 'closed';

  return (
    <Screen>
      <Stack.Screen options={{ title: t('token.trackTitle') }} />
      {token.person_name ? (
        <AppText variant="label" color="textMuted">
          {t('token.forPerson', { name: token.person_name })}
        </AppText>
      ) : null}

      {final ? (
        <Banner tone={token.status === 'done' ? 'success' : 'warning'}>
          {t(`token.final.${token.status}` as MessageKey)}
        </Banner>
      ) : queueClosed ? (
        <Banner tone="warning">{t('token.queueClosed')}</Banner>
      ) : (
        <LiveTokenCard
          clinicName={token.clinic_name}
          doctorName={`${token.doctor_name} · ${token.session_name}`}
          nowServing={token.queue.current_token_no}
          myTokenNo={token.token_no}
          ahead={token.status === 'called' ? null : token.ahead}
          avgConsultMinutes={token.avg_consult_minutes}
          paused={token.queue.status === 'paused'}
          arrived={token.arrived}
          onArrive={
            waiting ? () => void run(() => api.checkIn(token.token_id).then(() => null)) : undefined
          }
        />
      )}
      {error ? <Banner tone="danger">{error}</Banner> : null}

      {waiting && !queueClosed ? (
        <>
          <ChipGroup
            label={t('token.notifyAt')}
            options={THRESHOLD_CHOICES.map((n) => ({ value: n, label: String(n) }))}
            selected={token.notify_thresholds}
            onToggle={(n) => {
              const current = token.notify_thresholds;
              const next = current.includes(n) ? current.filter((x) => x !== n) : [...current, n];
              void run(() => api.setTokenThresholds(token.token_id, next));
            }}
          />
          {Platform.OS === 'web' && alerts !== 'unsupported' ? (
            alerts === 'granted' ? (
              <AppText variant="caption" color="textMuted">
                {t('token.alertsHint')}
              </AppText>
            ) : alerts === 'denied' ? (
              <Banner tone="warning">{t('token.alertsBlocked')}</Banner>
            ) : (
              <Button
                label={t('token.enableAlerts')}
                variant="secondary"
                onPress={() =>
                  void requestBrowserAlerts().then(() => setAlerts(browserAlertsState()))
                }
              />
            )
          ) : null}

          {!token.arrived ? (
            <>
              <TextField
                label={t('token.deskCode')}
                value={deskCode}
                onChangeText={(v) => setDeskCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                autoComplete="off"
                maxLength={16}
              />
              <Button
                label={t('token.checkIn')}
                variant="secondary"
                disabled={deskCode.length < 6}
                loading={busy}
                onPress={() => void run(() => api.checkInAtClinic(deskCode).then(() => null))}
              />
            </>
          ) : null}
        </>
      ) : null}

      {token.public_code && !final ? (
        <Button
          label={t('token.share')}
          variant="ghost"
          onPress={() => {
            const url = trackingLink(token.public_code!);
            void shareText(t('token.shareMessage', { url }), url);
          }}
        />
      ) : null}
      {waiting && !queueClosed ? (
        <Button label={t('token.cancel')} variant="ghost" onPress={() => setConfirmCancel(true)} />
      ) : null}
      <Button label={t('token.backHome')} variant="ghost" onPress={() => router.replace('/home')} />

      <ConfirmSheet
        visible={confirmCancel}
        title={t('token.cancel')}
        message={t('token.cancelConfirm')}
        busy={busy}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          void run(() => api.cancelToken(token.token_id).then(() => null));
        }}
      />
    </Screen>
  );
}
