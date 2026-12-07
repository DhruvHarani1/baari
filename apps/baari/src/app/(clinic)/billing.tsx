import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { BillingView, PlanView, UpiClaim } from '@baari/api';
import { normalizeUpiReference, upiPayUrl } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  ListRow,
  Screen,
  SectionTitle,
  spacing,
  TextField,
} from '@baari/ui';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Loading } from '@/components/loading';
import { QrCode } from '@/components/qr-code';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { rupees, shortDate } from '@/lib/money';
import { openExternal } from '@/lib/open-url';

type Interval = 'monthly' | 'yearly';

/**
 * Owner's plan and billing: trial status, choose a plan, payment history. Two payment modes:
 * "manual" (pay to the founder's UPI ID, then submit the UPI reference; an admin confirms) until
 * Baari has GST registration, then "razorpay" (online subscription with GST invoices).
 */
export default function Billing() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { activeClinic } = useAuth();
  const orgId = activeClinic?.organizationId;
  const isOwner = activeClinic?.role === 'owner';
  const [interval, setInterval] = useState<Interval>('yearly');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waitingForPayment, setWaitingForPayment] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [upiPlan, setUpiPlan] = useState<PlanView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const billing = useQuery({
    queryKey: ['billing', orgId],
    enabled: !!orgId && isOwner,
    queryFn: () => api.getBilling(orgId!),
    refetchInterval: waitingForPayment ? 10_000 : false,
  });

  if (!activeClinic) return null;
  if (!isOwner) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('billing.title') }} />
        <Banner tone="info">{t('billing.ownerOnly')}</Banner>
      </Screen>
    );
  }
  if (billing.isLoading || !billing.data) return <Loading />;
  const b = billing.data;
  const manual = b.payment_mode === 'manual';
  const paying = !manual && (b.status === 'active' || b.status === 'past_due');

  async function subscribe(plan: PlanView) {
    if (manual) {
      setNotice(null);
      setUpiPlan(plan);
      return;
    }
    setBusy(plan.code);
    setError(null);
    try {
      const { url } = await api.startSubscription(orgId!, plan.code, interval);
      setWaitingForPayment(true);
      openExternal(url);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    setBusy('cancel');
    setError(null);
    try {
      await api.cancelSubscription(orgId!);
      await queryClient.invalidateQueries({ queryKey: ['billing', orgId] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
      setConfirmCancel(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('billing.title') }} />
      <StatusCard billing={b} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {waitingForPayment && !paying ? (
        <>
          <Banner tone="info">{t('billing.payHint')}</Banner>
          <Button
            label={t('billing.refresh')}
            variant="secondary"
            onPress={() => void billing.refetch()}
          />
        </>
      ) : null}

      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {manual && upiPlan ? (
        <UpiPayCard
          billing={b}
          plan={upiPlan}
          interval={interval}
          onBack={() => setUpiPlan(null)}
          onSubmitted={async () => {
            setUpiPlan(null);
            setNotice(t('billing.upi.submitted'));
            await queryClient.invalidateQueries({ queryKey: ['billing', orgId] });
          }}
        />
      ) : null}

      {!paying && !upiPlan ? (
        <>
          {manual && b.override_until && new Date(b.override_until) > new Date() ? (
            <SectionTitle>{t('billing.renew')}</SectionTitle>
          ) : null}
          <ChipGroup
            options={[
              { value: 'yearly' as const, label: t('billing.yearly') },
              { value: 'monthly' as const, label: t('billing.monthly') },
            ]}
            selected={[interval]}
            onToggle={setInterval}
          />
          {b.plans.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              interval={interval}
              current={plan.code === b.plan_code}
              busy={busy === plan.code}
              onChoose={() => void subscribe(plan)}
            />
          ))}
          <AppText variant="caption" color="textMuted">
            {manual ? t('billing.upi.note') : t('billing.gstNote')}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t('billing.hospital')}
          </AppText>
        </>
      ) : null}

      {b.upi_claims.length ? (
        <>
          <SectionTitle>{t('billing.upi.claims')}</SectionTitle>
          {b.upi_claims.map((c) => (
            <ClaimRow key={c.id} claim={c} billing={b} />
          ))}
        </>
      ) : null}

      <SectionTitle>{t('billing.payments')}</SectionTitle>
      {b.payments.length === 0 ? (
        <AppText color="textMuted">{t('billing.noPayments')}</AppText>
      ) : null}
      {b.payments.map((p, i) => (
        <ListRow
          key={p.invoice_number ?? i}
          title={`₹${rupees(p.amount_paise)} · ${p.paid_at ? shortDate(p.paid_at) : ''}`}
          subtitle={p.invoice_number}
        />
      ))}

      {!manual && paying && b.has_razorpay && !b.cancel_at_period_end ? (
        <Button
          label={t('billing.cancel')}
          variant="ghost"
          onPress={() => setConfirmCancel(true)}
        />
      ) : null}
      <ConfirmSheet
        visible={confirmCancel}
        title={t('billing.cancel')}
        message={t('billing.cancelConfirm')}
        busy={busy === 'cancel'}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => void cancel()}
      />
    </Screen>
  );
}

function StatusCard({ billing: b }: { billing: BillingView }) {
  const t = useT();
  const plan = b.plans.find((p) => p.code === b.plan_code);
  let line: string;
  const paidByUpi = b.upi_claims.some(
    (c) =>
      c.status === 'approved' &&
      c.paid_until &&
      b.override_until &&
      new Date(c.paid_until).getTime() === new Date(b.override_until).getTime(),
  );
  const paidNow = paidByUpi && !!b.override_until && new Date(b.override_until) > new Date();
  if (b.override_until && new Date(b.override_until) > new Date()) {
    line = paidByUpi
      ? t('billing.paidUntil', { date: shortDate(b.override_until) })
      : t('billing.override', { date: shortDate(b.override_until) });
  } else if (b.cancel_at_period_end && b.current_period_end) {
    line = t('billing.cancelling', { date: shortDate(b.current_period_end) });
  } else if (b.status === 'trialing') {
    line = t('billing.status.trialing', {
      date: b.trial_ends_at ? shortDate(b.trial_ends_at) : '',
    });
  } else if (b.status === 'active') {
    line = t('billing.status.active', {
      date: b.current_period_end ? shortDate(b.current_period_end) : '',
    });
  } else {
    line = t(`billing.status.${b.status}` as MessageKey);
  }
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.flex}>
          {t('billing.current')}: {plan?.name ?? b.plan_code}
        </AppText>
        <Badge
          tone={b.ok ? 'success' : 'danger'}
          label={paidNow ? t('billing.badge.paid') : t(`subStatus.${b.status}` as MessageKey)}
        />
      </View>
      <AppText color={b.ok ? 'textMuted' : 'danger'}>{line}</AppText>
    </Card>
  );
}

const intervalLabel = (t: ReturnType<typeof useT>, interval: Interval) =>
  interval === 'yearly' ? t('billing.interval.yearly') : t('billing.interval.monthly');

/** Manual mode: QR / UPI ID to pay, then the UPI reference so the admin can find the payment. */
function UpiPayCard(props: {
  billing: BillingView;
  plan: PlanView;
  interval: Interval;
  onBack: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { activeClinic } = useAuth();
  const [reference, setReference] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { plan, interval, billing: b } = props;
  const amountPaise = interval === 'yearly' ? plan.price_paise_yearly : plan.price_paise_monthly;

  if (!b.upi) {
    return (
      <Card>
        <Banner tone="warning">{t('billing.upi.notReady')}</Banner>
        <Button label={t('billing.upi.back')} variant="ghost" onPress={props.onBack} />
      </Card>
    );
  }
  const url = upiPayUrl({
    vpa: b.upi.vpa,
    payee: b.upi.payee,
    amountPaise,
    note: t('billing.upi.txnNote', { plan: plan.name }),
  });

  async function submit() {
    const ref = normalizeUpiReference(reference);
    setInvalid(!ref);
    if (!ref || !activeClinic) return;
    setBusy(true);
    setError(null);
    try {
      await api.claimUpiPayment(activeClinic.organizationId, plan.code, interval, ref);
      await props.onSubmitted();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <AppText variant="heading">{t('billing.upi.title')}</AppText>
      <AppText>
        {t('billing.upi.amount', {
          amount: rupees(amountPaise),
          plan: plan.name,
          interval: intervalLabel(t, interval),
        })}
      </AppText>
      <View style={styles.qr}>
        <QrCode value={url} size={220} />
      </View>
      <AppText color="textMuted">{t('billing.upi.scan')}</AppText>
      <AppText variant="heading" align="center" selectable>
        {b.upi.vpa}
      </AppText>
      <AppText color="textMuted" align="center">
        {t('billing.upi.payee', { payee: b.upi.payee })}
      </AppText>
      <Button
        label={t('billing.upi.openApp')}
        variant="secondary"
        onPress={() => openExternal(url)}
      />
      <TextField
        label={t('billing.upi.reference')}
        value={reference}
        onChangeText={setReference}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={40}
        hint={t('billing.upi.referenceHint')}
        error={invalid ? t('billing.upi.referenceHint') : null}
        onSubmitEditing={() => void submit()}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('billing.upi.submit')} onPress={() => void submit()} loading={busy} />
      <Button label={t('billing.upi.back')} variant="ghost" onPress={props.onBack} />
    </Card>
  );
}

function ClaimRow({ claim: c, billing: b }: { claim: UpiClaim; billing: BillingView }) {
  const t = useT();
  const plan = b.plans.find((p) => p.code === c.plan_code);
  const status =
    c.status === 'approved'
      ? t('billing.upi.claim.approved', { date: c.paid_until ? shortDate(c.paid_until) : '' })
      : c.status === 'rejected'
        ? t('billing.upi.claim.rejected', { note: c.review_note ?? '' })
        : t('billing.upi.claim.pending');
  return (
    <ListRow
      title={`₹${rupees(c.amount_paise)} · ${plan?.name ?? c.plan_code} · ${shortDate(c.created_at)}`}
      subtitle={`${c.reference} · ${status}`}
    />
  );
}

function PlanCard(props: {
  plan: PlanView;
  interval: Interval;
  current: boolean;
  busy: boolean;
  onChoose: () => void;
}) {
  const t = useT();
  const { plan } = props;
  const price =
    props.interval === 'yearly'
      ? t('billing.perYear', { price: rupees(plan.price_paise_yearly) })
      : t('billing.perMonth', { price: rupees(plan.price_paise_monthly) });
  const features = Object.entries(plan.features)
    .filter(([, on]) => on)
    .map(([k]) => t(`billing.feature.${k}` as MessageKey));
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.flex}>
          {plan.name}
        </AppText>
        <AppText variant="heading" color="primary">
          {price}
        </AppText>
      </View>
      <AppText color="textMuted">
        {t('billing.planLimits', {
          doctors: plan.max_doctors,
          staff: plan.max_staff,
          messages: plan.included_messages,
        })}
      </AppText>
      {features.length ? <AppText color="textMuted">{features.join(' · ')}</AppText> : null}
      <Button
        label={t('billing.choose', { plan: plan.name })}
        variant={props.current ? 'primary' : 'secondary'}
        loading={props.busy}
        onPress={props.onChoose}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  qr: { alignItems: 'center', paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
