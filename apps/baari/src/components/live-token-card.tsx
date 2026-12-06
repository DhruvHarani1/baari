import { StyleSheet, View } from 'react-native';
import { estimateWait } from '@baari/core';
import { AppText, Badge, Button, Card, colors, radius, spacing } from '@baari/ui';
import { useT } from '@/lib/i18n';

export interface LiveTokenCardProps {
  clinicName: string;
  doctorName: string;
  nowServing: number | null;
  myTokenNo: number;
  /** null when the token is no longer waiting (called / done). */
  ahead: number | null;
  avgConsultMinutes: number;
  paused?: boolean;
  arrived?: boolean;
  onArrive?: () => void;
}

/** The patient's main screen: one big number, people ahead, estimate (docs/PLAN.md §6.3). */
export function LiveTokenCard(props: LiveTokenCardProps) {
  const t = useT();
  const { ahead } = props;
  const yourTurn = ahead === null;
  const wait = ahead !== null ? estimateWait(ahead, props.avgConsultMinutes) : null;

  return (
    <Card style={yourTurn && styles.turnCard}>
      <View>
        <AppText variant="heading">{props.clinicName}</AppText>
        <AppText color="textMuted">{props.doctorName}</AppText>
      </View>

      {props.paused ? <Badge tone="warning" label={t('token.paused')} /> : null}

      <View style={styles.center} accessibilityRole="summary">
        <AppText variant="label" color="textMuted">
          {t('token.nowServing')}
        </AppText>
        <AppText
          variant="hero"
          color="primary"
          accessibilityLabel={`${t('token.nowServing')} ${props.nowServing ?? '-'}`}
        >
          {props.nowServing ?? '–'}
        </AppText>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <AppText color="textMuted">{t('token.yours')}</AppText>
          <AppText variant="display">{props.myTokenNo}</AppText>
        </View>
        <View style={styles.stat}>
          <AppText color="textMuted">{t('token.ahead')}</AppText>
          <AppText variant="display" color={ahead !== null && ahead <= 3 ? 'warning' : 'text'}>
            {ahead ?? 0}
          </AppText>
        </View>
      </View>

      {yourTurn ? (
        <AppText variant="title" color="success" align="center">
          {t('token.yourTurn')}
        </AppText>
      ) : (
        <AppText variant="heading" align="center">
          ⏱{' '}
          {wait && wait.max <= 5
            ? t('token.estimateSoon')
            : t('token.estimate', { min: wait?.min ?? 0, max: wait?.max ?? 0 })}
        </AppText>
      )}

      {!yourTurn && props.onArrive ? (
        props.arrived ? (
          <Badge tone="success" label={t('token.arrivedDone')} />
        ) : (
          <Button label={t('token.arrived')} variant="secondary" onPress={props.onArrive} />
        )
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  turnCard: { borderColor: colors.success, borderWidth: 3, backgroundColor: colors.successSoft },
  center: { alignItems: 'center' },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
});
