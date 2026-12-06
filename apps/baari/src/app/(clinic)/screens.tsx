import { useState } from 'react';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { toBaariError } from '@baari/api';
import { AppText, Banner, Button, Card, Screen, ToggleRow } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { appUrl } from '@/lib/links';
import { openExternal } from '@/lib/open-url';

/** Owner: waiting-room TV screens. Each has a secret link that opens the live display. */
export default function Screens() {
  const t = useT();
  const errorText = useErrorText();
  const { activeClinic } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const screens = useQuery({
    queryKey: ['screens', activeClinic?.id],
    enabled: !!activeClinic,
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from('display_screens')
        .select('id, name, secret_code, voice_enabled, last_seen_at')
        .eq('clinic_id', activeClinic!.id)
        .order('created_at');
      if (e) throw toBaariError(e);
      return data;
    },
  });

  async function change(action: PromiseLike<{ error: unknown }>) {
    setError(null);
    const { error: e } = await action;
    if (e) setError(errorText(e));
    await screens.refetch();
  }

  if (!activeClinic) return null;
  return (
    <Screen>
      <Stack.Screen options={{ title: t('screens.title') }} />
      <AppText color="textMuted">{t('screens.hint')}</AppText>
      {screens.error ? <Banner tone="danger">{errorText(screens.error)}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {screens.data?.map((s) => {
        const url = `${appUrl()}/display/${s.secret_code}`;
        return (
          <Card key={s.id}>
            <AppText variant="heading">{s.name}</AppText>
            <AppText selectable>{url}</AppText>
            <AppText color="textMuted">
              {s.last_seen_at
                ? t('screens.lastSeen', { time: new Date(s.last_seen_at).toLocaleString('en-IN') })
                : t('screens.never')}
            </AppText>
            <ToggleRow
              label={t('screens.voice')}
              value={s.voice_enabled}
              onChange={(v) =>
                void change(
                  supabase.from('display_screens').update({ voice_enabled: v }).eq('id', s.id),
                )
              }
            />
            <Button
              label={t('screens.open')}
              variant="secondary"
              onPress={() => openExternal(url)}
            />
            <Button
              label={t('settings.remove')}
              variant="ghost"
              onPress={() => void change(supabase.from('display_screens').delete().eq('id', s.id))}
            />
          </Card>
        );
      })}
      <Button
        label={t('screens.add')}
        onPress={() =>
          void change(supabase.from('display_screens').insert({ clinic_id: activeClinic.id }))
        }
      />
    </Screen>
  );
}
