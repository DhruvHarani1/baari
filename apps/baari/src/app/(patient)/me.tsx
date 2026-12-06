import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { maskPhone } from '@baari/core';
import { AppText, Banner, Button, Screen, SectionTitle, TextField } from '@baari/ui';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { LanguageToggle } from '@/components/language-toggle';
import { useAuth } from '@/lib/auth';
import { api, supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useLanguage, useT } from '@/lib/i18n';

/** Patient settings: name, language, sign out, delete account (DPDP right to erasure). */
export default function PatientSettings() {
  const t = useT();
  const errorText = useErrorText();
  const { language } = useLanguage();
  const { me, refreshMe, signOut } = useAuth();
  const [name, setName] = useState(me?.profile.full_name ?? '');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!me) return null;

  async function saveName() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase
      .from('profiles')
      .update({ full_name: name.trim(), preferred_language: language })
      .eq('id', me!.profile.id);
    setBusy(false);
    if (e) setError(errorText(e));
    else {
      setSaved(true);
      void refreshMe();
    }
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteMyAccount();
      await signOut();
      router.replace('/login');
    } catch (e) {
      setError(errorText(e));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('patientSettings.title') }} />
      {me.profile.phone ? <AppText color="textMuted">{maskPhone(me.profile.phone)}</AppText> : null}
      <TextField
        label={t('patientSettings.name')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setSaved(false);
        }}
        maxLength={100}
      />
      <Button
        label={saved ? t('common.saved') : t('common.save')}
        variant="secondary"
        disabled={name.trim().length < 2 || saved}
        loading={busy}
        onPress={() => void saveName()}
      />
      <SectionTitle>{t('patientSettings.language')}</SectionTitle>
      <LanguageToggle />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <SectionTitle>{t('common.settings')}</SectionTitle>
      <Button
        label={t('common.signOut')}
        variant="secondary"
        onPress={() => void signOut().then(() => router.replace('/login'))}
      />
      <Button label={t('account.delete')} variant="ghost" onPress={() => setConfirmDelete(true)} />
      <ConfirmSheet
        visible={confirmDelete}
        title={t('account.delete')}
        message={t('account.deleteConfirm')}
        busy={busy}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void deleteAccount()}
      />
    </Screen>
  );
}
