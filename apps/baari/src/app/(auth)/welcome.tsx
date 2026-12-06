import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { AppText, Banner, Button, Screen, TextField } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useLanguage, useT } from '@/lib/i18n';

/** First sign-in: ask for the name and create the "self" person used for bookings. */
export default function Welcome() {
  const t = useT();
  const { language } = useLanguage();
  const errorText = useErrorText();
  const { session, me, refreshMe } = useAuth();
  const [name, setName] = useState(me?.profile.full_name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed || !session) return;
    setBusy(true);
    try {
      const uid = session.user.id;
      const r1 = await supabase
        .from('profiles')
        .update({ full_name: trimmed, preferred_language: language })
        .eq('id', uid);
      if (r1.error) throw r1.error;
      if (!me?.people.some((p) => p.relation === 'self')) {
        const r2 = await supabase
          .from('patient_people')
          .insert({ owner_profile_id: uid, full_name: trimmed, relation: 'self' });
        if (r2.error) throw r2.error;
      }
      await refreshMe();
      router.replace('/');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('app.name') }} />
      <AppText variant="title">{t('profile.setup.title')}</AppText>
      <TextField
        label={t('profile.setup.name')}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        maxLength={100}
        autoFocus
        onSubmitEditing={save}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button
        label={t('profile.setup.save')}
        onPress={save}
        loading={busy}
        disabled={!name.trim()}
      />
    </Screen>
  );
}
