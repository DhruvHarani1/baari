import { Stack } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { dictionaries, type MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const actionLabel = (action: string, t: ReturnType<typeof useT>) =>
  `audit.action.${action}` in dictionaries.en
    ? t(`audit.action.${action}` as MessageKey)
    : action.replace(/[._]/g, ' ');

/** Owner/admin view of who did what (bills, payments, stock, records), newest first. */
export default function AuditLog() {
  const t = useT();
  const errorText = useErrorText();
  const { orgId, can } = useHms();
  const log = useInfiniteQuery({
    queryKey: ['audit', orgId],
    enabled: !!orgId && can('setup'),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => api.listAuditLogs(orgId, pageParam),
    getNextPageParam: (last) => (last.length >= 100 ? last[last.length - 1]!.id : undefined),
  });
  if (!can('setup')) return <Banner tone="warning">{t('error.not_allowed')}</Banner>;
  const rows = log.data?.pages.flat() ?? [];
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('audit.title') }} />
      <AppText color="textMuted">{t('audit.hint')}</AppText>
      {log.isLoading ? <Loading /> : null}
      {log.error ? <Banner tone="danger">{errorText(log.error)}</Banner> : null}
      {log.data && rows.length === 0 ? (
        <AppText color="textMuted">{t('audit.empty')}</AppText>
      ) : null}
      {rows.map((r) => (
        <ListRow
          key={r.id}
          title={actionLabel(r.action, t)}
          subtitle={`${fmtDateTime(r.created_at)} · ${r.actor} · ${r.entity}`}
        />
      ))}
      {log.hasNextPage ? (
        <Button
          variant="secondary"
          label={t('audit.more')}
          loading={log.isFetchingNextPage}
          onPress={() => void log.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
