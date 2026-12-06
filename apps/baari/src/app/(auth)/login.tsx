import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { normalizeIndianMobile } from '@baari/core';
import { AppText, Banner, Button, Screen, spacing, TextField } from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { useAuth } from '@/lib/auth';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

export default function Login() {
  const t = useT();
  const errorText = useErrorText();
  const { session, sendOtp } = useAuth();
  const [phone, setPhone] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) return <Redirect href="/" />;

  const submit = async () => {
    const e164 = normalizeIndianMobile(phone);
    setInvalid(!e164);
    if (!e164) return;
    setBusy(true);
    setError(null);
    try {
      await sendOtp(e164);
      router.push({ pathname: '/verify', params: { phone: e164 } });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.brand}>
        <AppText variant="display" color="primary">
          {t('app.name')}
        </AppText>
        <AppText variant="heading" color="textMuted">
          {t('app.tagline')}
        </AppText>
      </View>
      <AppText variant="label">{t('language.choose')}</AppText>
      <LanguageToggle />
      <TextField
        label={t('auth.phone.title')}
        value={phone}
        onChangeText={setPhone}
        onSubmitEditing={submit}
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={16}
        placeholder="98765 43210"
        hint={t('auth.phone.hint')}
        error={invalid ? t('auth.phone.invalid') : null}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('auth.phone.continue')} onPress={submit} loading={busy} />
      <AppText variant="caption" color="textMuted">
        {t('auth.consent')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.xs },
});
