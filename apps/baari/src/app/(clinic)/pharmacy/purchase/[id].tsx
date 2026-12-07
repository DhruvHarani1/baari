import { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parseRupees } from '@baari/core';
import {
  AppText,
  Banner,
  Button,
  Card,
  maxDeskWidth,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { Field, Grid, Stat, Table } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtDateTime, inr, paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** One goods-received entry: lines, totals, payments to the supplier. */
export default function PurchaseDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const { can } = useHms();
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['purchase', id], queryFn: () => api.getPurchase(id) });
  const p = q.data;
  if (q.isLoading) return <Loading />;
  if (!p) return <Banner tone="danger">{errorText(q.error)}</Banner>;
  const owed = p.total_paise - p.paid_paise;
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: p.purchase_no }} />
      {saved ? <Banner tone="success">{t('purchase.saved', { no: p.purchase_no })}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <AppText variant="heading">{p.supplier_name}</AppText>
        <Field label={t('purchase.invoiceNo')} value={p.invoice_no ?? '—'} />
        <Field label={t('purchase.invoiceDate')} value={fmtDate(p.invoice_date) || '—'} />
        <AppText variant="caption" color="textMuted">
          {[
            fmtDateTime(p.created_at),
            p.created_by_name && t('purchase.receivedBy', { name: p.created_by_name }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </Card>
      <Grid min={180}>
        <Stat label={t('purchase.total')} value={inr(p.total_paise)} />
        <Stat label={t('purchase.paid')} value={inr(p.paid_paise)} tone="success" />
        <Stat
          label={t('purchase.unpaid')}
          value={inr(owed)}
          tone={owed > 0 ? 'warning' : 'neutral'}
        />
      </Grid>
      {owed > 0 && (can('pharmacy') || can('billing')) ? (
        <Button
          label={t('purchase.pay')}
          onPress={() => {
            setAmount(paiseToInput(owed));
            setPaying(true);
          }}
        />
      ) : null}
      <SectionTitle>{t('purchase.lines')}</SectionTitle>
      <Card>
        <Table
          columns={[
            { label: t('purchase.col.item'), flex: 3 },
            { label: t('purchase.batch'), flex: 2 },
            { label: t('purchase.col.expiry'), flex: 2 },
            { label: t('purchase.qty'), align: 'right' },
            { label: t('purchase.cost'), flex: 2, align: 'right' },
            { label: t('purchase.total'), flex: 2, align: 'right' },
          ]}
          rows={(p.items ?? []).map((i) => [
            i.name,
            i.batch_no,
            fmtDate(i.expiry_date),
            i.quantity,
            inr(i.cost_paise),
            inr(i.amount_paise),
          ])}
        />
      </Card>
      <Sheet visible={paying} onClose={() => setPaying(false)} title={t('purchase.pay')}>
        <TextField
          label={t('purchase.amount')}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          maxLength={12}
        />
        <Button
          label={t('purchase.pay')}
          onPress={async () => {
            const paise = parseRupees(amount);
            setPaying(false);
            setError(null);
            if (!paise) return setError(t('error.invalid_input'));
            try {
              await api.payPurchase(p.id, paise);
              for (const k of ['purchase', 'purchases', 'suppliers'])
                void queryClient.invalidateQueries({ queryKey: [k] });
            } catch (e) {
              setError(errorText(e));
            }
          }}
        />
      </Sheet>
    </Screen>
  );
}
