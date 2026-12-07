import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { normalizeEmail, normalizeIndianMobile } from '@baari/core';
import { AppText, Banner, Button, Screen, spacing, TextField } from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { useAuth, type OtpTarget } from '@/lib/auth';
import { useErrorText } from '@/lib/errors';
import { LOGIN_METHOD } from '@/lib/features';
import { useT } from '@/lib/i18n';

export default function Login() {
  const t = useT();
  const errorText = useErrorText();
  const { session, sendOtp } = useAuth();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const byEmail = LOGIN_METHOD === 'email';

  if (session) return <Redirect href="/" />;

  const submit = async () => {
    let target: OtpTarget | null = null;
    if (byEmail) {
      const email = normalizeEmail(value);
      if (email) target = { email };
    } else {
      const phone = normalizeIndianMobile(value);
      if (phone) target = { phone };
    }
    setInvalid(!target);
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      await sendOtp(target);
      router.push({ pathname: '/verify', params: target });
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
      {byEmail ? (
        <TextField
          label={t('auth.email.title')}
          value={value}
          onChangeText={setValue}
          onSubmitEditing={submit}
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={254}
          placeholder="name@gmail.com"
          hint={t('auth.email.hint')}
          error={invalid ? t('auth.email.invalid') : null}
        />
      ) : (
        <TextField
          label={t('auth.phone.title')}
          value={value}
          onChangeText={setValue}
          onSubmitEditing={submit}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={16}
          placeholder="98765 43210"
          hint={t('auth.phone.hint')}
          error={invalid ? t('auth.phone.invalid') : null}
        />
      )}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button
        label={byEmail ? t('auth.email.continue') : t('auth.phone.continue')}
        onPress={submit}
        loading={busy}
      />
      <AppText variant="caption" color="textMuted">
        {byEmail ? t('auth.consentEmail') : t('auth.consent')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.xs },
});
