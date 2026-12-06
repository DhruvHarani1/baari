import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { normalizeIndianMobile } from '@baari/core';
import {
  AppText,
  Button,
  colors,
  radius,
  Screen,
  spacing,
  touchTarget,
  typography,
} from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { PreviewBanner } from '@/components/preview-banner';
import { useT } from '@/lib/i18n';

export default function Login() {
  const t = useT();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const e164 = normalizeIndianMobile(phone);
    if (!e164) {
      setError(t('auth.phone.invalid'));
      return;
    }
    setError(null);
    // TODO(phase 2): supabase.auth.signInWithOtp({ phone: e164 }) and an OTP screen.
    router.replace('/home');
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
      <PreviewBanner />

      <AppText variant="label">{t('language.choose')}</AppText>
      <LanguageToggle />

      <AppText variant="title">{t('auth.phone.title')}</AppText>
      <View style={styles.phoneRow}>
        <AppText variant="heading" style={styles.prefix}>
          +91
        </AppText>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          onSubmitEditing={submit}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={14}
          placeholder="98765 43210"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('auth.phone.title')}
          style={styles.input}
        />
      </View>
      <AppText color={error ? 'danger' : 'textMuted'} accessibilityLiveRegion="polite">
        {error ?? t('auth.phone.hint')}
      </AppText>
      <Button label={t('auth.phone.continue')} onPress={submit} />
      <AppText variant="caption" color="textMuted">
        {t('auth.consent')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.xs },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: touchTarget + 8,
    paddingHorizontal: spacing.md,
  },
  prefix: { marginRight: spacing.sm },
  input: { flex: 1, ...typography.title, color: colors.text, paddingVertical: spacing.sm },
});
