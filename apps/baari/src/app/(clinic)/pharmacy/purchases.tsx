import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, Button, ChipGroup, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Grid, Row, Stat, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { exportCsv } from '@/lib/csv';
import { useErrorText } from '@/lib/errors';
import { fmtDate, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Goods received from suppliers, what is still owed, and the way to suppliers / a new purchase. */
export default function Purchases() {
  const t = useT();
  const errorText = useErrorText();
  const { orgId, can } = useHms();
  const [filter, setFilter] = useState<'all' | 'unpaid'>('all');
  const list = useQuery({
    queryKey: ['purchases', orgId, filter],
    enabled: !!orgId,
    queryFn: () => api.listPurchases(orgId, { unpaidOnly: filter === 'unpaid' }),
  });
  const suppliers = useQuery({
    queryKey: ['suppliers', orgId],
    enabled: !!orgId,
    queryFn: () => api.listSuppliers(orgId),
  });
  const rows = list.data ?? [];
  const due = (suppliers.data ?? []).reduce((s, x) => s + (x.due_paise ?? 0), 0);
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('purchase.title') }} />
      <Row>
        {can('pharmacy') ? (
          <Button label={t('purchase.new')} onPress={() => router.push('/pharmacy/purchase/new')} />
        ) : null}
        <Button
          variant="secondary"
          label={t('purchase.suppliers')}
          onPress={() => router.push('/pharmacy/suppliers')}
        />
      </Row>
      {suppliers.data ? (
        <Grid min={200}>
          <Stat
            label={t('purchase.totalDue')}
            value={inr(due)}
            tone={due ? 'warning' : 'neutral'}
            onPress={() => setFilter('unpaid')}
          />
          <Stat
            label={t('purchase.suppliers')}
            value={suppliers.data.filter((s) => s.is_active).length}
            onPress={() => router.push('/pharmacy/suppliers')}
          />
        </Grid>
      ) : null}
      <ChipGroup
        options={[
          { value: 'all' as const, label: t('purchase.all') },
          { value: 'unpaid' as const, label: t('purchase.unpaid') },
        ]}
        selected={[filter]}
        onToggle={setFilter}
      />
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {list.data && !rows.length ? (
        <AppText color="textMuted">{t('purchase.empty')}</AppText>
      ) : null}
      {rows.map((p) => {
        const owed = p.total_paise - p.paid_paise;
        return (
          <ListRow
            key={p.id}
            title={`${p.supplier_name} · ${p.purchase_no}`}
            subtitle={[
              p.invoice_no,
              fmtDate(p.invoice_date ?? p.created_at),
              t('purchase.lineCount', { count: p.item_count }),
              inr(p.total_paise),
            ]
              .filter(Boolean)
              .join(' · ')}
            right={
              owed > 0 ? (
                <StatusBadge label={t('purchase.due', { amount: inr(owed) })} tone="warning" />
              ) : (
                <StatusBadge label={t('purchase.paid')} tone="success" />
              )
            }
            onPress={() => router.push(`/pharmacy/purchase/${p.id}`)}
          />
        );
      })}
      {rows.length ? (
        <Button
          variant="secondary"
          label={t('export.csv')}
          onPress={() =>
            exportCsv('purchases.csv', [
              ['GRN', 'Date', 'Supplier', 'Invoice', 'Items', 'Total', 'Paid', 'Due'],
              ...rows.map((p) => [
                p.purchase_no,
                (p.invoice_date ?? p.created_at).slice(0, 10),
                p.supplier_name,
                p.invoice_no,
                p.item_count,
                p.total_paise / 100,
                p.paid_paise / 100,
                (p.total_paise - p.paid_paise) / 100,
              ]),
            ])
          }
        />
      ) : null}
    </Screen>
  );
}
