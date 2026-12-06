import { useEffect } from 'react';
import { Redirect, Stack, usePathname } from 'expo-router';
import { colors } from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { clearReturnTo, setReturnTo } from '@/lib/return-to';
import { supabase } from '@/lib/backend';
import { useLanguage, useT } from '@/lib/i18n';
import { usePushSetup } from '@/lib/push';

/** Patient mode: signed-in users. Registers this phone for queue notifications. */
export default function PatientLayout() {
  const t = useT();
  const { ready, session, me, meLoading, setMode } = useAuth();
  const pathname = usePathname();
  const signedIn = !!session;
  useEffect(() => {
    if (signedIn) clearReturnTo();
  }, [signedIn]);

  useEffect(() => setMode('patient'), [setMode]);
  usePushSetup(!!session);

  // Notifications are written in the language the patient last used in the app.
  const { language } = useLanguage();
  const profileId = me?.profile.id;
  const savedLanguage = me?.profile.preferred_language;
  useEffect(() => {
    if (profileId && savedLanguage && savedLanguage !== language) {
      void supabase.from('profiles').update({ preferred_language: language }).eq('id', profileId);
    }
  }, [profileId, savedLanguage, language]);

  if (!ready || meLoading) return <Loading />;
  if (!session) {
    setReturnTo(pathname); // come back here after signing in
    return <Redirect href="/login" />;
  }
  if (!me) return <Loading />;
  if (!me.profile.full_name) return <Redirect href="/welcome" />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        title: t('mode.patient'),
      }}
    >
      <Stack.Screen name="home" options={{ title: t('patient.home.title') }} />
    </Stack>
  );
}
