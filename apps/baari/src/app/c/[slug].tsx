import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { ClinicPage, SessionToday } from '@baari/api';
import { formatTime12 } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, Badge, Banner, Button, Card, Screen, spacing } from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { BookSheet } from '@/components/book-sheet';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { clinicLink } from '@/lib/links';
import { clearReturnTo, setReturnTo } from '@/lib/return-to';
import { shareText } from '@/lib/share';

/**
 * Clinic page: what a patient sees after scanning the clinic's QR code or opening its link.
 * Public (no login needed to look); signing in is asked only when getting a token.
 */
export default function ClinicPageScreen() {
  const t = useT();
  const errorText = useErrorText();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session: authSession } = useAuth();
  const [booking, setBooking] = useState<{ doctor: string; session: SessionToday } | null>(null);

  useEffect(() => clearReturnTo(), []);

  const page = useQuery({
    queryKey: ['clinic-page', slug],
    queryFn: () => api.getClinicPage(slug),
    refetchInterval: 30_000,
  });

  if (page.isLoading) return <Loading />;
  const clinic = page.data;

  function getToken(doctor: string, session: SessionToday) {
    if (!authSession) {
      setReturnTo(`/c/${slug}`);
      router.push('/login');
      return;
    }
    setBooking({ doctor, session });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: clinic?.name ?? t('clinicPage.today') }} />
      <LanguageToggle />
      {page.error ? <Banner tone="danger">{errorText(page.error)}</Banner> : null}
      {!clinic && !page.error ? (
        <>
          <Banner tone="warning">{t('clinicPage.notFound')}</Banner>
          <Button label={t('common.goHome')} variant="ghost" onPress={() => router.replace('/')} />
        </>
      ) : null}
      {clinic ? (
        <>
          <ClinicHeader clinic={clinic} />
          {!clinic.accepting ? (
            <Banner tone="warning">{t('clinicPage.notAccepting')}</Banner>
          ) : null}
          {clinic.doctors.length === 0 ? (
            <AppText color="textMuted">{t('clinicPage.noDoctors')}</AppText>
          ) : null}
          {clinic.doctors.map((d) => (
            <Card key={d.doctor_id}>
              <View>
                <AppText variant="heading">{d.name}</AppText>
                {d.speciality || d.qualification ? (
                  <AppText color="textMuted">
                    {[d.speciality, d.qualification].filter(Boolean).join(' · ')}
                  </AppText>
                ) : null}
              </View>
              {d.sessions.length === 0 ? (
                <AppText color="textMuted">{t('clinicPage.noSessions')}</AppText>
              ) : null}
              {d.sessions.map((s) => (
                <SessionRow
                  key={s.session_id}
                  session={s}
                  canBook={clinic.accepting && s.status === 'open'}
                  signedIn={!!authSession}
                  onGetToken={() => getToken(d.name, s)}
                />
              ))}
            </Card>
          ))}
        </>
      ) : null}
      {booking ? (
        // Mounted per opening: each opening gets a fresh request id (retries never book twice).
        <BookSheet
          doctorName={booking.doctor}
          session={booking.session}
          onClose={() => setBooking(null)}
        />
      ) : null}
    </Screen>
  );
}

function ClinicHeader({ clinic }: { clinic: ClinicPage }) {
  const t = useT();
  const address = [clinic.address_line, clinic.city, clinic.pincode].filter(Boolean).join(', ');
  const mapsQuery =
    clinic.lat !== null && clinic.lng !== null
      ? `${clinic.lat},${clinic.lng}`
      : `${clinic.name}, ${address}`;
  return (
    <View style={styles.header}>
      <AppText variant="title">{clinic.name}</AppText>
      {address ? <AppText color="textMuted">{address}</AppText> : null}
      <View style={styles.actions}>
        {clinic.phone ? (
          <Button
            label={t('clinicPage.call')}
            variant="secondary"
            onPress={() => void Linking.openURL(`tel:${clinic.phone}`)}
          />
        ) : null}
        {address ? (
          <Button
            label={t('clinicPage.map')}
            variant="secondary"
            onPress={() =>
              void Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`,
              )
            }
          />
        ) : null}
        <Button
          label={t('clinicPage.share')}
          variant="ghost"
          onPress={() =>
            void shareText(`${clinic.name}: ${clinicLink(clinic.slug)}`, clinicLink(clinic.slug))
          }
        />
      </View>
    </View>
  );
}

function SessionRow(props: {
  session: SessionToday;
  canBook: boolean;
  signedIn: boolean;
  onGetToken: () => void;
}) {
  const t = useT();
  const s = props.session;
  const tone = s.status === 'open' ? 'success' : s.status === 'full' ? 'warning' : 'neutral';
  return (
    <View style={styles.session}>
      <View style={styles.sessionTop}>
        <View style={styles.flex}>
          <AppText variant="label">{s.name}</AppText>
          <AppText color="textMuted">
            {formatTime12(s.start_time)}–{formatTime12(s.end_time)}
          </AppText>
        </View>
        <Badge
          tone={tone}
          label={t(`sessionStatus.${s.status}` as MessageKey, { time: formatTime12(s.opens_at) })}
        />
      </View>
      {s.queue_id ? (
        <AppText color="textMuted">
          {s.current_token_no ? `${t('clinicPage.nowServing', { no: s.current_token_no })} · ` : ''}
          {t('clinicPage.waiting', { count: s.waiting_count })}
          {s.paused ? ` · ${t('sessionStatus.paused')}` : ''}
        </AppText>
      ) : null}
      {props.canBook ? (
        <Button
          label={props.signedIn ? t('clinicPage.getToken') : t('clinicPage.signInToBook')}
          onPress={props.onGetToken}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  session: { gap: spacing.sm, paddingTop: spacing.sm },
  sessionTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
