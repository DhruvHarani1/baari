import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { BillListItem } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Badge, Banner, Button, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Row, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { exportCsv } from '@/lib/csv';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, fmtDateTime, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Bills of a day, or all unpaid bills. */
export default function Bills() {
  const t = useT();
  const errorText = useErrorText();
  const params = useLocalSearchParams<{ unpaid?: string }>();
  const { clinicId, today, can } = useHms();
  const [mode, setMode] = useState<'day' | 'unpaid'>(params.unpaid ? 'unpaid' : 'day');
  const [date, setDate] = useState(today);
  const list = useQuery({
    queryKey: ['bills', clinicId, mode, date],
    enabled: !!clinicId,
    queryFn: () =>
      api.listBills(clinicId, mode === 'unpaid' ? { unpaidOnly: true } : { from: date, to: date }),
  });
  const rows = list.data ?? [];
  const total = rows.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total_paise, 0);
  const due = rows.reduce((s, b) => s + b.due_paise, 0);

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('bills.title') }} />
      <Row>
        {can('billing') ? (
          <Button label={t('bills.new')} onPress={() => router.push('/bills/new')} />
        ) : null}
        {can('billing') || can('reports') ? (
          <Button
            variant="secondary"
            label={t('hms.module.reports')}
            onPress={() => router.push('/collections')}
          />
        ) : null}
        {can('billing') || can('reports') ? (
          <Button
            variant="secondary"
            label={t('claims.title')}
            onPress={() => router.push('/claims')}
          />
        ) : null}
        {rows.length ? (
          <Button
            variant="ghost"
            label={t('export.csv')}
            onPress={() =>
              exportCsv(`bills-${mode === 'unpaid' ? 'unpaid' : date}.csv`, [
                ['Bill', 'Date', 'Patient', 'UHID', 'Status', 'Total', 'Paid', 'Due'],
                ...rows.map((b) => [
                  b.bill_no,
                  b.created_at.slice(0, 10),
                  b.patient_name,
                  b.uhid,
                  b.status,
                  b.total_paise / 100,
                  b.paid_paise / 100,
                  b.due_paise / 100,
                ]),
              ])
            }
          />
        ) : null}
      </Row>
      <Tabs
        tabs={[
          { value: 'day', label: fmtDate(date) },
          { value: 'unpaid', label: t('bills.unpaid') },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'day' ? (
        <Row>
          <Button
            variant="ghost"
            label={t('hms.previousDay')}
            onPress={() => setDate(addDays(date, -1))}
          />
          {date < today ? (
            <Button
              variant="ghost"
              label={t('hms.nextDay')}
              onPress={() => setDate(addDays(date, 1))}
            />
          ) : null}
        </Row>
      ) : null}
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="warning">{errorText(list.error)}</Banner> : null}
      {rows.length ? (
        <AppText variant="heading">
          {`${t('bills.total')}: ${inr(total)} · ${t('bills.due')}: ${inr(due)}`}
        </AppText>
      ) : list.data ? (
        <AppText color="textMuted">{t('bills.empty')}</AppText>
      ) : null}
      {rows.map((b) => (
        <BillRow key={b.id} b={b} />
      ))}
    </Screen>
  );
}

function BillRow({ b }: { b: BillListItem }) {
  const t = useT();
  const status =
    b.status === 'cancelled'
      ? { label: t('bills.status.cancelled'), tone: 'neutral' as const }
      : b.due_paise <= 0
        ? { label: t('bills.paid'), tone: 'success' as const }
        : b.paid_paise > 0
          ? { label: t('bills.partlyPaid'), tone: 'warning' as const }
          : { label: t(`bills.status.${b.status}` as MessageKey), tone: 'warning' as const };
  return (
    <ListRow
      title={`${b.bill_no} · ${b.patient_name} · ${inr(b.total_paise)}`}
      subtitle={[
        b.uhid,
        fmtDateTime(b.created_at),
        b.due_paise > 0 ? `${t('bills.due')} ${inr(b.due_paise)}` : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      right={<Badge label={status.label} tone={status.tone} />}
      onPress={() => router.push(`/bills/${b.id}`)}
    />
  );
}
