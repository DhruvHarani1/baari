import { Platform } from 'react-native';
import { Redirect } from 'expo-router';
import { AppText, Screen } from '@baari/ui';
import { useT } from '@/lib/i18n';

/** Platform admin panel (web only). Phase 4: clinic verification, plans, support view. */
export default function Admin() {
  const t = useT();
  if (Platform.OS !== 'web') return <Redirect href="/" />;
  return (
    <Screen>
      <AppText variant="title">{t('admin.title')}</AppText>
    </Screen>
  );
}
