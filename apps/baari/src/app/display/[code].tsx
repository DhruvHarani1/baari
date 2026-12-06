import { Platform, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { AppText, colors, spacing } from '@baari/ui';
import { DEMO_CLINIC, demoQueue } from '@/lib/demo';
import { useT } from '@/lib/i18n';

/** Waiting-room TV display (web only). Opened with a secret display code; no login. */
export default function Display() {
  const t = useT();
  if (Platform.OS !== 'web') return <Redirect href="/" />;

  const tokens = demoQueue();
  const current = tokens.find((tok) => tok.status === 'called');
  const upcoming = tokens.filter((tok) => tok.status === 'arrived').slice(0, 3);

  return (
    <View style={styles.root}>
      <AppText variant="title" color="onPrimary">
        {DEMO_CLINIC.clinicName} · {DEMO_CLINIC.doctorName}
      </AppText>
      <AppText variant="display" color="onPrimary">
        {t('display.nowServing')}
      </AppText>
      <AppText color="onPrimary" style={styles.huge}>
        {current?.tokenNo ?? '–'}
      </AppText>
      <AppText variant="title" color="onPrimary">
        {t('display.next')}: {upcoming.map((tok) => tok.tokenNo).join(' · ')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.xxxl,
  },
  huge: { fontSize: 240, lineHeight: 260, fontWeight: '800' },
});
