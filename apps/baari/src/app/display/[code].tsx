import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { subscribeToQueue, type DisplayPanel, type DisplayView } from '@baari/api';
import { translate, type Language } from '@baari/i18n';
import { AppText, colors, radius, spacing } from '@baari/ui';
import { api, supabase } from '@/lib/backend';

/**
 * Waiting-room TV display (web only, docs/PLAN.md §6.5). Opened with the screen's secret code, no
 * login. Live through each queue's broadcast, with a 20 s poll as a safety net. Numbers only.
 */
export default function Display() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const queryClient = useQueryClient();
  const display = useQuery({
    queryKey: ['display', code],
    queryFn: () => api.getDisplay(code),
    refetchInterval: 20_000,
    enabled: Platform.OS === 'web',
  });
  const data = display.data;
  const queueIds = (data?.panels ?? []).map((p) => p.queue_id).join(',');

  useEffect(() => {
    if (!queueIds) return;
    const refetch = () => void queryClient.invalidateQueries({ queryKey: ['display', code] });
    const unsubscribers = queueIds.split(',').map((id) => subscribeToQueue(supabase, id, refetch));
    return () => unsubscribers.forEach((u) => u());
  }, [queueIds, code, queryClient]);

  useAnnouncements(data);

  if (Platform.OS !== 'web') return <Redirect href="/" />;
  const lang: Language = data?.language ?? 'en';
  const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
    translate(lang, key, params);

  let body;
  if (display.isLoading) body = null;
  else if (!data) body = <Message text={t('display.notFound')} />;
  else if (data.locked) body = <Message text={t('display.locked')} />;
  else if (!data.panels?.length) body = <Message text={t('display.noQueues')} />;
  else {
    body = (
      <View style={styles.panels}>
        {data.panels.map((p) => (
          <Panel key={p.queue_id} panel={p} single={data.panels!.length === 1} t={t} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false, title: data?.clinic_name ?? 'Baari' }} />
      <View style={styles.header}>
        <AppText variant="title" color="onPrimary">
          {data?.clinic_name ?? ''}
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={() => void document.documentElement.requestFullscreen?.().catch(() => {})}
          style={styles.fullscreen}
        >
          <AppText color="onPrimary">{t('display.fullscreen')}</AppText>
        </Pressable>
      </View>
      {body}
      <AppText variant="caption" color="onPrimary" align="center">
        Baari
      </AppText>
    </View>
  );
}

function Panel(props: {
  panel: DisplayPanel;
  single: boolean;
  t: (key: 'display.nowServing' | 'display.next' | 'token.paused') => string;
}) {
  const { panel: p, t } = props;
  return (
    <View style={[styles.panel, props.single && styles.panelSingle]}>
      <AppText variant="title" color="onPrimary" align="center">
        {p.doctor_name} · {p.session_name}
      </AppText>
      {p.status === 'paused' ? (
        <AppText variant="heading" color="onPrimary" align="center">
          {t('token.paused')}
          {p.paused_message ? `: ${p.paused_message}` : ''}
        </AppText>
      ) : null}
      <AppText variant="heading" color="onPrimary" align="center">
        {t('display.nowServing')}
      </AppText>
      <AppText color="onPrimary" align="center" style={props.single ? styles.huge : styles.big}>
        {p.current_token_no ?? '–'}
      </AppText>
      <AppText variant="title" color="onPrimary" align="center">
        {t('display.next')}: {p.next.length ? p.next.join(' · ') : '–'}
      </AppText>
    </View>
  );
}

function Message({ text }: { text: string }) {
  return (
    <View style={styles.message}>
      <AppText variant="display" color="onPrimary" align="center">
        {text}
      </AppText>
    </View>
  );
}

/** Speaks "Token number 15, please go to Dr. Sharma" when a panel's number changes. */
function useAnnouncements(data: DisplayView | null | undefined) {
  const last = useRef<Map<string, number | null> | null>(null);
  useEffect(() => {
    if (!data?.panels) return;
    const previous = last.current;
    last.current = new Map(data.panels.map((p) => [p.queue_id, p.current_token_no]));
    if (!previous || !data.voice_enabled || typeof speechSynthesis === 'undefined') return;
    const lang = data.language ?? 'en';
    for (const p of data.panels) {
      if (p.current_token_no !== null && previous.get(p.queue_id) !== p.current_token_no) {
        const utterance = new SpeechSynthesisUtterance(
          translate(lang, 'display.announce', { token: p.current_token_no, doctor: p.doctor_name }),
        );
        utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        speechSynthesis.speak(utterance);
      }
    }
  }, [data]);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fullscreen: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.onPrimary,
  },
  panels: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  panel: {
    flexGrow: 1,
    flexBasis: 420,
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryPressed,
  },
  panelSingle: { backgroundColor: 'transparent' },
  big: { fontSize: 160, lineHeight: 176, fontWeight: '800' },
  huge: { fontSize: 260, lineHeight: 280, fontWeight: '800' },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
