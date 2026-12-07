import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatTime12, pickCurrentSession, zonedNow } from '@baari/core';
import { toBaariError, type SnapshotToken } from '@baari/api';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  colors,
  ListRow,
  maxDeskWidth,
  Screen,
  Sheet,
  spacing,
  TextField,
} from '@baari/ui';
import { TokenActionsSheet } from '@/components/token-actions-sheet';
import { WalkinSheet } from '@/components/walkin-sheet';
import { SubscriptionBanner } from '@/components/subscription-banner';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { useLiveQueueSnapshot } from '@/lib/live-queue';

const WAITING = new Set(['booked', 'arrived']);

/** Receptionist / doctor queue screen (docs/PLAN.md §6.4). */
export default function ClinicQueue() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const desk = width >= 900;
  const { activeClinic } = useAuth();
  const doctors = useClinicDoctors(activeClinic?.id);

  // Today's sessions in the clinic's own timezone.
  const today = zonedNow(activeClinic?.timezone ?? 'Asia/Kolkata');
  const sessions = useMemo(
    () =>
      (doctors.data ?? [])
        .filter((d) => d.is_active)
        .flatMap((d) =>
          d.doctor_sessions
            .filter((s) => s.is_active && s.weekday === today.weekday)
            .map((s) => ({ ...s, doctorName: d.display_name })),
        ),
    [doctors.data, today.weekday],
  );
  const [chosenSession, setSessionId] = useState<string | null>(null);
  const sessionId =
    chosenSession && sessions.some((s) => s.id === chosenSession)
      ? chosenSession
      : (pickCurrentSession(sessions, today.minutes)?.id ?? null);

  const opened = useQuery({
    queryKey: ['open-queue', sessionId, today.date],
    enabled: !!sessionId,
    queryFn: () => api.openTodayQueue(sessionId!),
  });
  const queueId = opened.data?.queue_id;
  const snapshot = useLiveQueueSnapshot(queueId);
  const q = snapshot.data;

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [walkinOpen, setWalkinOpen] = useState(false);
  const [selected, setSelected] = useState<SnapshotToken | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseMessage, setPauseMessage] = useState('');
  const [endOpen, setEndOpen] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['queue-snapshot', queueId] });
  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (success) setNotice(success);
    } catch (e) {
      setError(errorText(e));
      if (toBaariError(e).code === 'version_conflict') void refresh();
    } finally {
      setBusy(false);
      void refresh();
    }
  };

  const tokens = q?.tokens ?? [];
  const current = tokens.find((tk) => tk.status === 'called') ?? null;
  const waiting = tokens.filter((tk) => WAITING.has(tk.status));
  const nextUp = waiting.find((tk) => tk.status === 'arrived') ?? null;
  const skipped = tokens.filter((tk) => tk.status === 'skipped');
  const finished = tokens.filter((tk) => ['done', 'cancelled', 'no_show'].includes(tk.status));
  const closed = q?.status === 'closed';

  if (!activeClinic) return null;

  const header = (
    <>
      {activeClinic.orgStatus === 'pending_verification' ? (
        <Banner tone="info">{t('clinic.pending')}</Banner>
      ) : null}
      <SubscriptionBanner />
      {sessions.length === 0 && !doctors.isLoading ? (
        <Banner tone="warning">{t('clinic.queue.noSessionsToday')}</Banner>
      ) : null}
      {sessions.length > 1 ? (
        <ChipGroup
          label={t('clinic.queue.chooseSession')}
          options={sessions.map((s) => ({
            value: s.id,
            label: `${s.doctorName} · ${s.name} (${formatTime12(s.start_time)}–${formatTime12(s.end_time)})`,
          }))}
          selected={sessionId ? [sessionId] : []}
          onToggle={setSessionId}
        />
      ) : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}
    </>
  );

  const controls = q ? (
    <Card>
      <View style={styles.row}>
        <AppText variant="title">
          {t('clinic.queue.now')}: {q.current_token_no ?? '–'}
        </AppText>
        <AppText variant="title" color="textMuted">
          {t('clinic.queue.waiting')}: {q.waiting_count}
        </AppText>
      </View>
      {q.status === 'paused' ? (
        <Banner tone="warning">
          {t('clinic.queue.paused')}
          {q.paused_message ? ` · ${q.paused_message}` : ''}
        </Banner>
      ) : null}
      {closed ? (
        <Banner tone="info">{t('clinic.queue.closed')}</Banner>
      ) : (
        <>
          <Button
            size="huge"
            label={t('clinic.queue.next')}
            sublabel={
              nextUp
                ? t('clinic.queue.calls', { token: nextUp.token_no })
                : t('clinic.queue.nobody')
            }
            disabled={busy}
            onPress={() => run(() => api.callNext(q.queue_id, q.version))}
          />
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button
                label={t('clinic.queue.walkin')}
                variant="secondary"
                onPress={() => setWalkinOpen(true)}
              />
            </View>
            <View style={styles.flex}>
              <Button
                label={`↶ ${t('clinic.queue.undo')}`}
                variant="secondary"
                disabled={busy}
                onPress={() => run(() => api.undoLast(q.queue_id))}
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              {q.status === 'paused' ? (
                <Button
                  label={t('clinic.queue.resume')}
                  variant="ghost"
                  onPress={() => run(() => api.resumeQueue(q.queue_id))}
                />
              ) : (
                <Button
                  label={t('clinic.queue.pause')}
                  variant="ghost"
                  onPress={() => setPauseOpen(true)}
                />
              )}
            </View>
            <View style={styles.flex}>
              <Button
                label={
                  q.bookings_closed
                    ? t('clinic.queue.openBookings')
                    : t('clinic.queue.closeBookings')
                }
                variant="ghost"
                onPress={() => run(() => api.setBookingsClosed(q.queue_id, !q.bookings_closed))}
              />
            </View>
          </View>
        </>
      )}
    </Card>
  ) : null;

  const tokenRow = (tk: SnapshotToken) => (
    <ListRow
      key={tk.id}
      title={`${tk.token_no}  ${tk.name ?? ''}`}
      subtitle={[
        tk.source === 'walkin' ? t('clinic.token.walkin') : null,
        tk.is_priority ? t('clinic.token.priority') : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      onPress={closed ? undefined : () => setSelected(tk)}
      right={
        <Badge
          tone={
            tk.status === 'called'
              ? 'success'
              : tk.status === 'arrived'
                ? 'success'
                : tk.status === 'skipped'
                  ? 'warning'
                  : 'neutral'
          }
          label={tk.status === 'booked' ? t('clinic.queue.atHome') : t(`status.${tk.status}`)}
        />
      }
    />
  );

  const list = q ? (
    <Card style={styles.flex}>
      {current ? tokenRow(current) : null}
      {waiting.map(tokenRow)}
      {skipped.length ? <AppText variant="label">{t('clinic.queue.skipped')}</AppText> : null}
      {skipped.map(tokenRow)}
      {finished.length ? (
        <Button
          variant="ghost"
          label={
            showDone
              ? t('clinic.queue.hideDone')
              : t('clinic.queue.showDone', { count: finished.length })
          }
          onPress={() => setShowDone((v) => !v)}
        />
      ) : null}
      {showDone ? finished.map(tokenRow) : null}
    </Card>
  ) : null;

  return (
    <Screen maxWidth={desk ? maxDeskWidth : undefined}>
      <Stack.Screen options={{ title: activeClinic.name }} />
      {header}
      {desk ? (
        <View style={styles.desk}>
          <View style={styles.flex}>{controls}</View>
          {list}
        </View>
      ) : (
        <>
          {controls}
          {list}
        </>
      )}
      {q && !closed ? (
        <Button
          label={t('clinic.queue.endSession')}
          variant="ghost"
          onPress={() => setEndOpen(true)}
        />
      ) : null}
      <Button
        label={`🏥 ${t('hms.home')}`}
        variant="secondary"
        onPress={() => router.navigate('/hospital')}
      />
      <Button
        label={t('common.settings')}
        variant="secondary"
        onPress={() => router.push('/settings')}
      />
      <Button
        label={t('mode.switchToPatient')}
        variant="ghost"
        onPress={() => router.replace('/home')}
      />

      {sessionId ? (
        <WalkinSheet
          sessionId={sessionId}
          visible={walkinOpen}
          onClose={() => setWalkinOpen(false)}
          onCreated={(no) => {
            setWalkinOpen(false);
            setNotice(t('clinic.queue.tokenCreated', { token: no }));
            void refresh();
          }}
        />
      ) : null}
      <TokenActionsSheet
        token={selected}
        onClose={() => setSelected(null)}
        onAction={(fn) => run(fn)}
      />
      <Sheet
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title={t('clinic.queue.pause')}
      >
        <TextField
          label={t('clinic.queue.pauseMessage')}
          value={pauseMessage}
          onChangeText={setPauseMessage}
          maxLength={200}
        />
        <Button
          label={t('clinic.queue.pause')}
          onPress={() => {
            setPauseOpen(false);
            if (q) void run(() => api.pauseQueue(q.queue_id, pauseMessage));
          }}
        />
      </Sheet>
      <Sheet
        visible={endOpen}
        onClose={() => setEndOpen(false)}
        title={t('clinic.queue.endSession')}
      >
        <AppText>{t('clinic.queue.endSessionConfirm')}</AppText>
        <Button
          label={t('common.confirm')}
          onPress={() => {
            setEndOpen(false);
            if (q) void run(() => api.closeQueue(q.queue_id));
          }}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setEndOpen(false)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  desk: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  current: { backgroundColor: colors.successSoft },
});
