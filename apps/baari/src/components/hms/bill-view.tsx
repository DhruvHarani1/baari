import { View } from 'react-native';
import type { Bill } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, spacing } from '@baari/ui';
import { Row, Table } from '@/components/hms/ui';
import { fmtDateTime, inr } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Items and totals of a bill (screen and print). */
export function BillLines({ bill }: { bill: Bill }) {
  const t = useT();
  const hasTax = bill.items.some((i) => i.tax_paise > 0);
  return (
    <View style={{ gap: spacing.sm }}>
      <Table
        columns={[
          { label: '#', flex: 0.3 },
          { label: t('bills.description'), flex: 3 },
          { label: t('bills.qty'), flex: 0.6, align: 'right' },
          { label: t('bills.rate'), flex: 1, align: 'right' },
          ...(hasTax ? [{ label: t('bills.tax'), flex: 0.8, align: 'right' as const }] : []),
          { label: t('hms.amount'), flex: 1.1, align: 'right' },
        ]}
        rows={bill.items.map((i, n) => [
          String(n + 1),
          <View key="d">
            <AppText>{i.description}</AppText>
            <AppText variant="caption" color="textMuted">
              {t(`bills.category.${i.category}` as MessageKey)}
            </AppText>
          </View>,
          String(Number(i.quantity)),
          inr(i.unit_price_paise),
          ...(hasTax ? [i.tax_rate ? `${Number(i.tax_rate)}%` : '—'] : []),
          inr(i.amount_paise + i.tax_paise),
        ])}
      />
      <View style={{ alignSelf: 'flex-end', minWidth: 260, gap: 2 }}>
        <Totals label={t('bills.subtotal')} value={inr(bill.subtotal_paise)} />
        {bill.tax_paise ? <Totals label={t('bills.tax')} value={inr(bill.tax_paise)} /> : null}
        {bill.discount_paise ? (
          <Totals
            label={`${t('bills.discount').replace(/ \(.*\)/, '')}${bill.discount_reason ? ` (${bill.discount_reason})` : ''}`}
            value={`− ${inr(bill.discount_paise)}`}
          />
        ) : null}
        <Totals label={t('bills.total')} value={inr(bill.total_paise)} strong />
        <Totals label={t('bills.paidAmount')} value={inr(bill.paid_paise)} />
        {bill.status !== 'cancelled' ? (
          <Totals label={t('bills.due')} value={inr(bill.due_paise)} strong={bill.due_paise > 0} />
        ) : null}
      </View>
    </View>
  );
}

function Totals({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <Row>
      <AppText variant={strong ? 'heading' : 'body'} style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText variant={strong ? 'heading' : 'body'}>{value}</AppText>
    </Row>
  );
}

export function PaymentList({ bill }: { bill: Bill }) {
  const t = useT();
  if (!bill.payments.length) return <AppText color="textMuted">{t('bills.noPayments')}</AppText>;
  return (
    <View style={{ gap: 4 }}>
      {bill.payments.map((p) => (
        <Row key={p.id}>
          <AppText style={{ flex: 1 }}>
            {fmtDateTime(p.received_at)} · {t(`bills.method.${p.method}` as MessageKey)}
            {p.reference ? ` · ${p.reference}` : ''}
            {p.note ? ` · ${p.note}` : ''}
          </AppText>
          <AppText variant="label" color={p.amount_paise < 0 ? 'danger' : 'text'}>
            {p.amount_paise < 0 ? `− ${inr(-p.amount_paise)}` : inr(p.amount_paise)}
          </AppText>
        </Row>
      ))}
    </View>
  );
}
