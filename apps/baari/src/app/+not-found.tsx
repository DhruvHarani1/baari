import { Link } from 'expo-router';
import { AppText, Screen } from '@baari/ui';
import { useT } from '@/lib/i18n';

export default function NotFound() {
  const t = useT();
  return (
    <Screen>
      <AppText variant="title">{t('common.notFound')}</AppText>
      <Link href="/">
        <AppText color="primary">{t('common.goHome')}</AppText>
      </Link>
    </Screen>
  );
}
