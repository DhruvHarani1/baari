import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import { AppText, ListRow, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { api } from '@/lib/backend';
import { useT } from '@/lib/i18n';

export default function Visits() {
  const t = useT();
  const visits = useQuery({ queryKey: ['my-visits'], queryFn: () => api.getMyVisits(50) });
  if (visits.isLoading) return <Loading />;
  const rows = visits.data ?? [];
  return (
    <Screen>
      <Stack.Screen options={{ title: t('visits.title') }} />
      {rows.length === 0 ? <AppText color="textMuted">{t('visits.empty')}</AppText> : null}
      {rows.map((v) => (
        <ListRow
          key={v.token_id}
          title={`#${v.token_no} · ${v.clinic_name}`}
          subtitle={[v.date, v.doctor_name, v.person_name, t(`status.${v.status}` as MessageKey)]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: v.clinic_slug } })}
        />
      ))}
    </Screen>
  );
}
