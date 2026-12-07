import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Bill } from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  maxDeskWidth,
  Screen,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { BillLines, PaymentList } from '@/components/hms/bill-view';
import { InsuranceCard, InsuranceForm } from '@/components/hms/insurance-sheet';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PaymentFields, type PaymentDraft } from '@/components/hms/payment-fields';
import { Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, inr, paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** One bill: items, totals, payments; receive payment, refund, finalise, cancel, print. */
export default function BillDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can } = useHms();
  const bill = useQuery({ queryKey: ['bill', id], queryFn: () => api.getBill(id) });
  const [sheet, setSheet] = useState<'pay' | 'refund' | 'cancel' | 'insurance' | null>(null);
  const [payment, setPayment] = useState<PaymentDraft>({
    amount: '',
    method: 'cash',
    reference: '',
  });
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (bill.isLoading) return <Loading />;
  if (!bill.data) return <Banner tone="danger">{errorText(bill.error)}</Banner>;
  const b = bill.data;

  const run = async (fn: () => Promise<Bill>, success: string) => {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(['bill', id], await fn());
      setNotice(success);
      setSheet(null);
      void queryClient.invalidateQueries({ queryKey: ['bills'] });
      void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const pay = (sign: 1 | -1) => {
    const amount = parseRupees(payment.amount);
    if (!amount) return setError(t('error.invalid_input'));
    void run(
      () =>
        api.addBillPayment(b.id, {
          amount_paise: sign * amount,
          method: payment.method,
          reference: payment.reference,
        }),
      t('bills.paymentAdded'),
    );
  };

  const status =
    b.status === 'cancelled'
      ? { label: t('bills.status.cancelled'), tone: 'neutral' as const }
      : b.status === 'final' && b.due_paise <= 0
        ? { label: t('bills.paid'), tone: 'success' as const }
        : { label: t(`bills.status.${b.status}` as MessageKey), tone: 'warning' as const };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: b.bill_no }} />
      {b.patient ? (
        <PatientBanner patient={b.patient} />
      ) : (
        <Card>
          <AppText variant="title">{b.customer_name}</AppText>
          <AppText color="textMuted">{t('hms.walkIn')}</AppText>
        </Card>
      )}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {b.status === 'cancelled' ? (
        <Banner tone="warning">{`${t('bills.status.cancelled')}: ${b.cancel_reason ?? ''}`}</Banner>
      ) : null}
      <Card>
        <Row>
          <AppText variant="heading" style={{ flex: 1 }}>
            {b.bill_no} · {fmtDateTime(b.created_at)}
          </AppText>
          <Badge label={status.label} tone={status.tone} />
        </Row>
        <BillLines bill={b} />
      </Card>
      {b.insurer ? (
        <InsuranceCard
          bill={b}
          onEdit={
            can('billing') && b.status !== 'cancelled' ? () => setSheet('insurance') : undefined
          }
        />
      ) : null}
      <Card>
        <AppText variant="heading">{t('bills.payments')}</AppText>
        <PaymentList bill={b} />
      </Card>
      <Row>
        {b.status !== 'cancelled' && b.due_paise > 0 && can('billing') ? (
          <Button
            label={`${t('bills.addPayment')} · ${inr(b.due_paise)}`}
            onPress={() => {
              setPayment({ amount: paiseToInput(b.due_paise), method: 'cash', reference: '' });
              setSheet('pay');
            }}
          />
        ) : null}
        {b.status === 'draft' && can('billing') ? (
          <Button
            variant="secondary"
            label={t('bills.finalize')}
            onPress={() => run(() => api.finalizeBill(b.id), t('hms.saved'))}
            loading={busy}
          />
        ) : null}
        {!b.insurer && can('billing') && b.status !== 'cancelled' ? (
          <Button
            variant="secondary"
            label={t('claims.addInsurance')}
            onPress={() => setSheet('insurance')}
          />
        ) : null}
        <Button
          variant="secondary"
          label={`🖨️ ${t('hms.print')}`}
          onPress={() => router.push(`/print/bill/${b.id}`)}
        />
        {b.admission_id && can('ipd') ? (
          <Button
            variant="ghost"
            label={t('ipd.title')}
            onPress={() => router.push(`/ipd/${b.admission_id}`)}
          />
        ) : null}
        {can('setup') && b.paid_paise > 0 ? (
          <Button
            variant="ghost"
            label={t('bills.refund')}
            onPress={() => {
              setPayment({ amount: '', method: 'cash', reference: '' });
              setSheet('refund');
            }}
          />
        ) : null}
        {can('setup') && b.status !== 'cancelled' ? (
          <Button variant="ghost" label={t('bills.cancel')} onPress={() => setSheet('cancel')} />
        ) : null}
      </Row>

      <Sheet
        visible={sheet === 'pay' || sheet === 'refund'}
        onClose={() => setSheet(null)}
        title={t(sheet === 'refund' ? 'bills.refundTitle' : 'bills.addPayment')}
      >
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <PaymentFields value={payment} onChange={setPayment} />
        <Button
          label={t(sheet === 'refund' ? 'bills.refund' : 'bills.addPayment')}
          onPress={() => pay(sheet === 'refund' ? -1 : 1)}
          loading={busy}
        />
      </Sheet>
      <Sheet
        visible={sheet === 'insurance'}
        onClose={() => setSheet(null)}
        title={t('claims.insurance')}
      >
        {sheet === 'insurance' ? (
          <InsuranceForm
            bill={b}
            onSaved={(next) => {
              queryClient.setQueryData(['bill', id], next);
              void queryClient.invalidateQueries({ queryKey: ['claims'] });
              setSheet(null);
              setNotice(t('hms.saved'));
            }}
          />
        ) : null}
      </Sheet>
      <Sheet visible={sheet === 'cancel'} onClose={() => setSheet(null)} title={t('bills.cancel')}>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <TextField
          label={t('bills.cancelReason')}
          value={reason}
          onChangeText={setReason}
          maxLength={200}
        />
        <Button
          label={t('bills.cancel')}
          disabled={!reason.trim()}
          onPress={() => run(() => api.cancelBill(b.id, reason), t('bills.status.cancelled'))}
          loading={busy}
        />
      </Sheet>
    </Screen>
  );
}
