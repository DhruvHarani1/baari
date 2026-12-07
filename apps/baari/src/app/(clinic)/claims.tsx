import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { CLAIM_STATUSES, type ClaimStatus } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ChipGroup, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Grid, Stat, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { exportCsv } from '@/lib/csv';
import { useErrorText } from '@/lib/errors';
import { fmtDate, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Insurance / TPA claims across bills, filtered by status, with totals and CSV export. */
export default function Claims() {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId } = useHms();
  const [status, setStatus] = useState<ClaimStatus | ''>('');
  const list = useQuery({
    queryKey: ['claims', clinicId, status],
    enabled: !!clinicId,
    queryFn: () => api.listClaims(clinicId, status || undefined),
  });
  const rows = list.data ?? [];
  const claimed = rows.reduce((s, c) => s + (c.claim_amount_paise ?? 0), 0);
  const approved = rows.reduce((s, c) => s + (c.approved_paise ?? 0), 0);
  const pending = rows
    .filter((c) => c.claim_status !== 'settled' && c.claim_status !== 'rejected')
    .reduce((s, c) => s + (c.claim_amount_paise ?? 0), 0);
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('claims.title') }} />
      <ChipGroup
        options={[
          { value: '' as const, label: t('claims.all') },
          ...CLAIM_STATUSES.map((c) => ({
            value: c,
            label: t(`claims.status.${c}` as MessageKey),
          })),
        ]}
        selected={[status]}
        onToggle={setStatus}
      />
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {rows.length ? (
        <Grid min={200}>
          <Stat label={t('claims.amount')} value={inr(claimed)} />
          <Stat label={t('claims.approved')} value={inr(approved)} tone="success" />
          <Stat
            label={t('claims.pending')}
            value={inr(pending)}
            tone={pending ? 'warning' : 'neutral'}
          />
        </Grid>
      ) : list.data ? (
        <AppText color="textMuted">{t('claims.empty')}</AppText>
      ) : null}
      {rows.map((c) => (
        <ListRow
          key={c.id}
          title={`${c.patient_name} · ${c.bill_no}`}
          subtitle={[
            c.insurer,
            c.tpa,
            c.claim_no,
            c.claim_amount_paise != null ? inr(c.claim_amount_paise) : null,
            fmtDate(c.created_at),
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            c.claim_status ? (
              <StatusBadge
                label={t(`claims.status.${c.claim_status}` as MessageKey)}
                tone={
                  c.claim_status === 'settled'
                    ? 'success'
                    : c.claim_status === 'rejected'
                      ? 'danger'
                      : 'warning'
                }
              />
            ) : null
          }
          onPress={() => router.push(`/bills/${c.id}`)}
        />
      ))}
      {rows.length ? (
        <Button
          variant="secondary"
          label={t('export.csv')}
          onPress={() =>
            exportCsv('claims.csv', [
              [
                'Bill',
                'Date',
                'Patient',
                'UHID',
                'Insurer',
                'TPA',
                'Policy',
                'Claim no',
                'Status',
                'Bill total',
                'Claimed',
                'Approved',
              ],
              ...rows.map((c) => [
                c.bill_no,
                c.created_at.slice(0, 10),
                c.patient_name,
                c.uhid,
                c.insurer,
                c.tpa,
                c.policy_no,
                c.claim_no,
                c.claim_status,
                c.total_paise / 100,
                c.claim_amount_paise != null ? c.claim_amount_paise / 100 : null,
                c.approved_paise != null ? c.approved_paise / 100 : null,
              ]),
            ])
          }
        />
      ) : null}
    </Screen>
  );
}
