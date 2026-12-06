import { useEffect } from 'react';
import { Redirect, Stack, usePathname, useSegments } from 'expo-router';
import { colors } from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { clearReturnTo, setReturnTo } from '@/lib/return-to';
import { useT } from '@/lib/i18n';

/** Clinic mode: signed-in staff only. Users with no clinic are sent to registration. */
export default function ClinicLayout() {
  const t = useT();
  const { ready, session, me, meLoading, setMode } = useAuth();
  const pathname = usePathname();
  const signedIn = !!session;
  useEffect(() => {
    if (signedIn) clearReturnTo();
  }, [signedIn]);
  const segments = useSegments();

  useEffect(() => setMode('clinic'), [setMode]);

  if (!ready || meLoading) return <Loading />;
  if (!session) {
    setReturnTo(pathname); // come back here after signing in
    return <Redirect href="/login" />;
  }
  if (!me) return <Loading />;
  if (!me.profile.full_name) return <Redirect href="/welcome" />;
  const onRegister = (segments as string[]).includes('register-clinic');
  if (me.memberships.length === 0 && !onRegister) return <Redirect href="/register-clinic" />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        title: t('mode.clinic'),
      }}
    />
  );
}
