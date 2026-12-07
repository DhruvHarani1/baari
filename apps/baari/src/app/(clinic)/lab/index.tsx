import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { LabOrderListItem } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Row, StatusBadge, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, labTone, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Tab = 'work' | 'completed' | 'today';

/** Lab worklist: samples to collect and results to enter, reports ready, today's orders. */
export default function Lab() {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId, today, can } = useHms();
  const [tab, setTab] = useState<Tab>('work');
  const orders = useQuery({
    queryKey: ['lab-orders', clinicId, tab],
    enabled: !!clinicId,
    refetchInterval: 30_000,
    queryFn: () =>
      tab === 'completed'
        ? api.listLabOrders(clinicId, { status: 'completed' })
        : tab === 'today'
          ? api.listLabOrders(clinicId, { date: today })
          : api.listLabOrders(clinicId),
  });
  const rows = (orders.data ?? []).filter(
    (o) => tab !== 'work' || o.status === 'ordered' || o.status === 'collected',
  );
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('lab.title') }} />
      <Row>
        <Button label={t('lab.newOrder')} onPress={() => router.push('/lab/new')} />
        {can('lab') ? (
          <Button
            variant="secondary"
            label={t('lab.tests')}
            onPress={() => router.push('/lab/tests')}
          />
        ) : null}
      </Row>
      <Tabs
        tabs={[
          { value: 'work', label: `${t('lab.status.ordered')} / ${t('lab.status.collected')}` },
          { value: 'completed', label: t('lab.status.completed') },
          { value: 'today', label: t('hms.todayButton') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {orders.isLoading ? <Loading /> : null}
      {orders.error ? <Banner tone="danger">{errorText(orders.error)}</Banner> : null}
      {orders.data && rows.length === 0 ? (
        <AppText color="textMuted">{t('lab.empty')}</AppText>
      ) : null}
      {rows.map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
    </Screen>
  );
}

function OrderRow({ order: o }: { order: LabOrderListItem }) {
  const t = useT();
  return (
    <ListRow
      title={`${o.is_urgent ? '⚡ ' : ''}${o.patient.full_name} · ${o.order_no}`}
      subtitle={[
        o.tests.join(', '),
        t('lab.progress', { done: o.done, total: o.total }),
        fmtDateTime(o.ordered_at),
        o.paid === false ? t('lab.unpaid') : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      right={
        <StatusBadge label={t(`lab.status.${o.status}` as MessageKey)} tone={labTone(o.status)} />
      }
      onPress={() => router.push(`/lab/${o.id}`)}
    />
  );
}
