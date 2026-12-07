import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, Button, colors, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { QrCode } from '@/components/qr-code';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

// Credit-card size (85.6 × 54 mm), printed at actual size.
const PRINT_CSS = `
@media print {
  #noprint-toolbar { display: none !important; }
  body { background: #fff !important; }
  @page { margin: 10mm; }
  #id-card { width: 85.6mm !important; height: 54mm !important; }
}`;

/** Wallet-size patient ID card. The QR holds only the UHID, so a lost card reveals nothing else. */
export default function PrintPatientCard() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { clinic } = useHms();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['patient-chart', id], queryFn: () => api.getPatientChart(id) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Banner tone="danger">{errorText(q.error)}</Banner>;
  const p = q.data.patient;
  const web = Platform.OS === 'web';
  return (
    <ScrollView contentContainerStyle={styles.outer}>
      <Stack.Screen options={{ headerShown: false, title: t('patients.idCard') }} />
      {web ? <style>{PRINT_CSS}</style> : null}
      <View style={styles.toolbar} nativeID="noprint-toolbar">
        <Button
          variant="ghost"
          label="←"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/patients'))}
        />
        {web ? (
          <Button
            label={`🖨️ ${t('hms.print')}`}
            onPress={() => (globalThis as { print?: () => void }).print?.()}
          />
        ) : null}
      </View>
      <View style={styles.card} nativeID="id-card">
        <View style={styles.band}>
          <AppText variant="label" color="onPrimary" numberOfLines={1}>
            {clinic?.name ?? ''}
          </AppText>
          <AppText variant="caption" color="onPrimary">
            {t('patients.idCard')}
          </AppText>
        </View>
        <View style={styles.body}>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="heading" numberOfLines={2}>
              {p.full_name}
            </AppText>
            <AppText variant="label">{`${t('patients.uhid')}: ${p.uhid}`}</AppText>
            <AppText variant="caption">{ageSex(p)}</AppText>
            {p.blood_group ? (
              <AppText variant="caption">{`${t('patients.bloodGroup')}: ${p.blood_group}`}</AppText>
            ) : null}
            {p.emergency_contact_phone ? (
              <AppText variant="caption" numberOfLines={1}>
                {`${t('patients.idCardEmergency')}: ${[p.emergency_contact_name, p.emergency_contact_phone].filter(Boolean).join(' ')}`}
              </AppText>
            ) : null}
          </View>
          <QrCode value={p.uhid} size={92} />
        </View>
        <AppText variant="caption" color="textMuted" style={{ paddingHorizontal: 12 }}>
          {t('patients.idCardHint')}
        </AppText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  outer: { padding: spacing.lg, alignItems: 'center', gap: spacing.lg, backgroundColor: '#fff' },
  toolbar: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignSelf: 'stretch',
    justifyContent: 'space-between',
  },
  card: {
    width: 342,
    height: 216,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: '#fff',
    paddingBottom: 8,
  },
  band: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  body: { flex: 1, flexDirection: 'row', padding: 12, gap: 8, alignItems: 'center' },
});
