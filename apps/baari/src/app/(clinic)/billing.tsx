import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { BillingView, PlanView } from '@baari/api';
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
} from '@baari/ui';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { rupees, shortDate } from '@/lib/money';
import { openExternal } from '@/lib/open-url';

type Interval = 'monthly' | 'yearly';

/** Owner's plan and billing: trial status, choose a plan (Razorpay), payments with invoices. */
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
  const paying = b.status === 'active' || b.status === 'past_due';

  async function subscribe(plan: PlanView) {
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

      {!paying ? (
        <>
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
            {t('billing.gstNote')}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t('billing.hospital')}
          </AppText>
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

      {paying && b.has_razorpay && !b.cancel_at_period_end ? (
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
  if (b.override_until && new Date(b.override_until) > new Date()) {
    line = t('billing.override', { date: shortDate(b.override_until) });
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
          label={t(`subStatus.${b.status}` as MessageKey)}
        />
      </View>
      <AppText color={b.ok ? 'textMuted' : 'danger'}>{line}</AppText>
    </Card>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
