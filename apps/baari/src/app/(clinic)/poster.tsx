import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Button, Card, Screen, colors, spacing } from '@baari/ui';
import { QrCode } from '@/components/qr-code';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useT } from '@/lib/i18n';
import { appUrl, clinicLink } from '@/lib/links';

/**
 * Printable A4 poster for the waiting room / desk: QR to the clinic page (get a token from home or
 * here) and QR for desk check-in. On web, "Print" opens the browser's print dialog.
 */
export default function Poster() {
  const t = useT();
  const { activeClinic } = useAuth();
  const desk = useQuery({
    queryKey: ['desk-code', activeClinic?.id],
    enabled: !!activeClinic,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_secrets')
        .select('desk_qr_code')
        .eq('clinic_id', activeClinic!.id)
        .maybeSingle();
      return data?.desk_qr_code ?? null;
    },
  });
  if (!activeClinic) return null;
  const link = clinicLink(activeClinic.slug);

  return (
    <Screen>
      <Stack.Screen options={{ title: t('poster.title') }} />
      {Platform.OS === 'web' ? (
        <Button label={t('poster.print')} onPress={() => window.print()} />
      ) : null}
      <Card style={styles.poster}>
        <AppText variant="title" align="center">
          {activeClinic.name}
        </AppText>
        <AppText variant="heading" align="center" color="primary">
          {t('poster.headline')}
        </AppText>
        <View style={styles.qr}>
          <QrCode value={link} size={260} />
        </View>
        <AppText align="center">{t('poster.steps')}</AppText>
        <AppText variant="caption" align="center" color="textMuted" selectable>
          {link}
        </AppText>
        {desk.data ? (
          <View style={styles.desk}>
            <AppText variant="label" align="center">
              {t('poster.deskTitle')}
            </AppText>
            <View style={styles.qr}>
              <QrCode value={`${appUrl()}/checkin/${desk.data}`} size={150} />
            </View>
            <AppText variant="caption" align="center" color="textMuted">
              {t('poster.deskCode', { code: desk.data })}
            </AppText>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  poster: { alignItems: 'center', gap: spacing.md, borderColor: colors.primary, borderWidth: 2 },
  qr: { alignItems: 'center', paddingVertical: spacing.sm },
  desk: {
    alignSelf: 'stretch',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
});
