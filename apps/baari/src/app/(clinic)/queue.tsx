import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { isWaiting, nextToCall } from '@baari/core';
import { AppText, Badge, Button, Card, colors, maxDeskWidth, Screen, spacing } from '@baari/ui';
import { PreviewBanner } from '@/components/preview-banner';
import { DEMO_CLINIC, demoQueue, type DemoToken } from '@/lib/demo';
import { useT } from '@/lib/i18n';

/**
 * Receptionist queue screen (docs/PLAN.md §6.4). Phase 0: works on local sample data so the
 * layout can be reviewed on phone and desk PC. Phase 2 replaces state changes with RPC calls.
 */
export default function ClinicQueue() {
  const t = useT();
  const { width } = useWindowDimensions();
  const desk = width >= 900;
  const [tokens, setTokens] = useState<DemoToken[]>(demoQueue);
  const [history, setHistory] = useState<DemoToken[][]>([]);

  const current = tokens.find((tok) => tok.status === 'called') ?? null;
  const next = nextToCall(tokens, 'arrived_only');
  const waiting = tokens.filter((tok) => isWaiting(tok.status));

  const callNext = () => {
    if (!next) return;
    setHistory((h) => [...h.slice(-9), tokens]);
    setTokens((list) =>
      list.map((tok) =>
        tok.id === next.id
          ? { ...tok, status: 'called' }
          : tok.status === 'called'
            ? { ...tok, status: 'done' }
            : tok,
      ),
    );
  };
  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setTokens(prev);
    setHistory((h) => h.slice(0, -1));
  };

  const controls = (
    <Card>
      <View style={styles.headerRow}>
        <AppText variant="heading">
          {DEMO_CLINIC.doctorName} · {DEMO_CLINIC.sessionName}
        </AppText>
      </View>
      <View style={styles.headerRow}>
        <AppText variant="title">
          {t('clinic.queue.now')}: {current?.tokenNo ?? '–'}
        </AppText>
        <AppText variant="title" color="textMuted">
          {t('clinic.queue.waiting')}: {waiting.length}
        </AppText>
      </View>
      <Button
        size="huge"
        label={t('clinic.queue.next')}
        sublabel={
          next ? t('clinic.queue.calls', { token: next.tokenNo }) : t('clinic.queue.nobody')
        }
        disabled={!next}
        onPress={callNext}
      />
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <Button label={t('clinic.queue.walkin')} variant="secondary" />
        </View>
        <View style={styles.flex}>
          <Button
            label={`↶ ${t('clinic.queue.undo')}`}
            variant="secondary"
            disabled={!history.length}
            onPress={undo}
          />
        </View>
      </View>
    </Card>
  );

  const list = (
    <Card style={styles.flex}>
      {waiting.map((tok) => (
        <View key={tok.id} style={styles.tokenRow}>
          <AppText variant="heading" style={styles.tokenNo}>
            {tok.tokenNo}
          </AppText>
          <AppText style={styles.flex}>{tok.name}</AppText>
          {tok.status === 'arrived' ? (
            <Badge tone="success" label={`✓ ${t('clinic.queue.arrived')}`} />
          ) : (
            <Badge label={t('clinic.queue.atHome')} />
          )}
        </View>
      ))}
    </Card>
  );

  return (
    <Screen maxWidth={desk ? maxDeskWidth : undefined}>
      <PreviewBanner />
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
      <Button
        label={t('mode.switchToPatient')}
        variant="ghost"
        onPress={() => router.push('/home')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  desk: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tokenNo: { width: 40 },
});
