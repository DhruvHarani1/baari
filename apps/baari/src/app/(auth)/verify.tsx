import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { maskPhone } from '@baari/core';
import { AppText, Banner, Button, Screen, TextField } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

export default function Verify() {
  const t = useT();
  const errorText = useErrorText();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { verifyOtp, sendOtp } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (value = code) => {
    if (value.length !== 6 || !phone) return;
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(phone, value);
      router.replace('/');
    } catch (e) {
      const text = errorText(e);
      setError(text === t('error.unknown') ? t('auth.otp.invalid') : text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('auth.otp.title') }} />
      <AppText color="textMuted">
        {t('auth.otp.sentTo', { phone: phone ? maskPhone(phone) : '' })}
      </AppText>
      <TextField
        label={t('auth.otp.title')}
        value={code}
        onChangeText={(v) => {
          const digits = v.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          if (digits.length === 6) void submit(digits);
        }}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        maxLength={6}
        autoFocus
        large
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button
        label={t('auth.otp.verify')}
        onPress={() => submit()}
        loading={busy}
        disabled={code.length !== 6}
      />
      <Button
        label={t('auth.otp.resend')}
        variant="ghost"
        onPress={() => phone && sendOtp(phone).catch((e) => setError(errorText(e)))}
      />
      <Button label={t('auth.otp.changeNumber')} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
