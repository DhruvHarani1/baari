import { useEffect, useState } from 'react';
import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { AppText, Banner, Button, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { clearReturnTo, setReturnTo } from '@/lib/return-to';

/** Opened by scanning the desk QR at the clinic: marks all of today's tokens there as arrived. */
export default function DeskCheckIn() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { ready, session } = useAuth();
  const [result, setResult] = useState<{ count?: number; error?: string } | null>(null);

  useEffect(() => {
    if (!session) return;
    clearReturnTo();
    let cancelled = false;
    api
      .checkInAtClinic(code)
      .then((count) => {
        if (cancelled) return;
        setResult({ count });
        void queryClient.invalidateQueries({ queryKey: ['my-tokens'] });
      })
      .catch((e) => !cancelled && setResult({ error: errorText(e) }));
    return () => {
      cancelled = true;
    };
  }, [session, code, errorText, queryClient]);

  if (!ready) return <Loading />;
  if (!session) {
    setReturnTo(`/checkin/${code}`);
    return <Redirect href="/login" />;
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('checkin.title') }} />
      {!result ? <AppText>{t('checkin.working')}</AppText> : null}
      {result?.error ? <Banner tone="danger">{result.error}</Banner> : null}
      {result?.count === 0 ? <Banner tone="warning">{t('checkin.none')}</Banner> : null}
      {result?.count ? <Banner tone="success">{t('checkin.done')}</Banner> : null}
      <Button label={t('token.backHome')} onPress={() => router.replace('/home')} />
    </Screen>
  );
}
