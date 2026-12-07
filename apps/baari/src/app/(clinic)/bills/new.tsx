import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  SERVICE_CATEGORIES,
  type BillItemInput,
  type Patient,
  type ServiceCategory,
} from '@baari/api';
import { lineTotal, parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  ListRow,
  maxDeskWidth,
  Screen,
  SectionTitle,
  spacing,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { PaymentFields, type PaymentDraft } from '@/components/hms/payment-fields';
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, paiseToInput, useHms } from '@/lib/hms';
import { useServices } from '@/lib/hms-data';
import { useT } from '@/lib/i18n';

interface Line {
  key: string;
  service_id?: string;
  description: string;
  category: ServiceCategory;
  quantity: string;
  rate: string;
  tax_rate: number;
}

/** Make a bill: patient (or walk-in name), items from the price list or typed, discount, payment. */
export default function NewBill() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { patient: patientParam } = useLocalSearchParams<{ patient?: string }>();
  const { orgId, clinicId } = useHms();
  const services = useServices(orgId);
  const preset = useQuery({
    queryKey: ['patient-chart', patientParam],
    enabled: !!patientParam,
    queryFn: () => api.getPatientChart(patientParam!),
  });
  const [picked, setPicked] = useState<Patient | null>(null);
  const patient = picked ?? preset.data?.patient ?? null;
  const [walkIn, setWalkIn] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [filter, setFilter] = useState('');
  const [custom, setCustom] = useState({
    description: '',
    rate: '',
    category: 'other' as ServiceCategory,
  });
  const [discount, setDiscount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [collect, setCollect] = useState(true);
  const [payment, setPayment] = useState<PaymentDraft>({
    amount: '',
    method: 'cash',
    reference: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const totals = lines.reduce(
    (acc, l) => {
      const x = lineTotal(Number(l.quantity) || 0, parseRupees(l.rate) ?? 0, l.tax_rate);
      return { amount: acc.amount + x.amount, tax: acc.tax + x.tax };
    },
    { amount: 0, tax: 0 },
  );
  const discountPaise = parseRupees(discount) ?? 0;
  const total = Math.max(0, totals.amount + totals.tax - discountPaise);
  const add = (l: Omit<Line, 'key'>) =>
    setLines((x) => [...x, { ...l, key: Math.random().toString(36).slice(2) }]);
  const update = (key: string, patch: Partial<Line>) =>
    setLines((x) => x.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = async (draft: boolean) => {
    setError(null);
    if (!patient && !walkIn.trim()) return setError(t('bills.needPatient'));
    if (!draft && lines.length === 0) return setError(t('bills.needItem'));
    const items: BillItemInput[] = [];
    for (const l of lines) {
      const rate = parseRupees(l.rate);
      const qty = Number(l.quantity);
      if (rate == null || !(qty > 0)) return setError(t('error.invalid_input'));
      items.push({
        service_id: l.service_id,
        description: l.description,
        category: l.category,
        quantity: qty,
        unit_price_paise: rate,
        tax_rate: l.tax_rate,
      });
    }
    const paid = collect ? parseRupees(payment.amount || paiseToInput(total)) : null;
    setBusy(true);
    try {
      const bill = await api.createBill(
        clinicId,
        {
          patient_id: patient?.id,
          customer_name: patient ? undefined : walkIn.trim(),
          items,
          discount_paise: discountPaise,
          discount_reason: discountReason,
          payment:
            paid && paid > 0
              ? { amount_paise: paid, method: payment.method, reference: payment.reference }
              : undefined,
        },
        draft,
      );
      void queryClient.invalidateQueries({ queryKey: ['bills'] });
      void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
      router.replace(`/bills/${bill.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const shown = (services.data ?? []).filter((s) =>
    s.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('bills.newTitle') }} />
      {error ? <Banner tone="danger">{error}</Banner> : null}

      <SectionTitle>{t('bills.billTo')}</SectionTitle>
      {patient ? (
        <PatientBanner
          patient={patient}
          right={<LinkButton label={t('hms.edit')} onPress={() => setPicked(null)} />}
        />
      ) : (
        <Card>
          <TextField
            label={`${t('hms.walkIn')}: ${t('hms.walkInName')}`}
            value={walkIn}
            onChangeText={setWalkIn}
            maxLength={100}
          />
          <AppText variant="caption" color="textMuted">
            {t('hms.orPatient')}
          </AppText>
          <PatientSearch onPick={setPicked} />
        </Card>
      )}

      <SectionTitle>{t('bills.items')}</SectionTitle>
      {lines.map((l) => {
        const x = lineTotal(Number(l.quantity) || 0, parseRupees(l.rate) ?? 0, l.tax_rate);
        return (
          <Card key={l.key}>
            <Row>
              <AppText variant="label" style={{ flex: 1 }}>
                {l.description}
              </AppText>
              <AppText variant="label">{inr(x.total)}</AppText>
              <LinkButton
                label={t('hms.remove')}
                onPress={() => setLines((ls) => ls.filter((y) => y.key !== l.key))}
              />
            </Row>
            <Row>
              <View style={{ width: 100 }}>
                <TextField
                  label={t('bills.qty')}
                  value={l.quantity}
                  onChangeText={(v) => update(l.key, { quantity: v })}
                  keyboardType="decimal-pad"
                  maxLength={7}
                />
              </View>
              <View style={{ width: 140 }}>
                <TextField
                  label={t('bills.rate')}
                  value={l.rate}
                  onChangeText={(v) => update(l.key, { rate: v })}
                  keyboardType="decimal-pad"
                  maxLength={10}
                />
              </View>
              {l.tax_rate ? (
                <AppText variant="caption" color="textMuted">
                  {`${t('bills.tax')} ${l.tax_rate}%`}
                </AppText>
              ) : null}
            </Row>
          </Card>
        );
      })}

      <Card>
        <AppText variant="heading">{t('bills.addFromList')}</AppText>
        <TextField label={t('hms.search')} value={filter} onChangeText={setFilter} />
        <View style={{ maxHeight: 320 }}>
          {shown.slice(0, 30).map((s) => (
            <ListRow
              key={s.id}
              title={s.name}
              subtitle={`${t(`bills.category.${s.category}` as MessageKey)} · ${inr(s.price_paise)}`}
              onPress={() =>
                add({
                  service_id: s.id,
                  description: s.name,
                  category: s.category,
                  quantity: '1',
                  rate: paiseToInput(s.price_paise),
                  tax_rate: Number(s.tax_rate),
                })
              }
            />
          ))}
        </View>
        <AppText variant="heading">{t('bills.customItem')}</AppText>
        <TextField
          label={t('bills.description')}
          value={custom.description}
          onChangeText={(description) => setCustom((c) => ({ ...c, description }))}
          maxLength={200}
        />
        <ChipGroup
          options={SERVICE_CATEGORIES.map((c) => ({
            value: c,
            label: t(`bills.category.${c}` as MessageKey),
          }))}
          selected={[custom.category]}
          onToggle={(category) => setCustom((c) => ({ ...c, category }))}
        />
        <Row>
          <View style={{ width: 160 }}>
            <TextField
              label={t('bills.rate')}
              value={custom.rate}
              onChangeText={(rate) => setCustom((c) => ({ ...c, rate }))}
              keyboardType="decimal-pad"
              maxLength={10}
            />
          </View>
          <Button
            variant="secondary"
            label={t('hms.add')}
            disabled={!custom.description.trim() || parseRupees(custom.rate) == null}
            onPress={() => {
              add({
                description: custom.description.trim(),
                category: custom.category,
                quantity: '1',
                rate: custom.rate,
                tax_rate: 0,
              });
              setCustom({ description: '', rate: '', category: 'other' });
            }}
          />
        </Row>
      </Card>

      <Card>
        <Row>
          <AppText style={{ flex: 1 }}>{t('bills.subtotal')}</AppText>
          <AppText>{inr(totals.amount)}</AppText>
        </Row>
        {totals.tax ? (
          <Row>
            <AppText style={{ flex: 1 }}>{t('bills.tax')}</AppText>
            <AppText>{inr(totals.tax)}</AppText>
          </Row>
        ) : null}
        <Row>
          <View style={{ width: 160 }}>
            <TextField
              label={t('bills.discount')}
              value={discount}
              onChangeText={setDiscount}
              keyboardType="decimal-pad"
              maxLength={10}
            />
          </View>
          {discountPaise > 0 ? (
            <View style={{ flex: 1, minWidth: 180 }}>
              <TextField
                label={t('bills.discountReason')}
                value={discountReason}
                onChangeText={setDiscountReason}
                maxLength={200}
              />
            </View>
          ) : null}
        </Row>
        <Row>
          <AppText variant="title" style={{ flex: 1 }}>
            {t('bills.total')}
          </AppText>
          <AppText variant="title">{inr(total)}</AppText>
        </Row>
      </Card>

      <Card>
        <ToggleRow label={t('bills.collectNow')} value={collect} onChange={setCollect} />
        {collect ? (
          <PaymentFields
            value={{ ...payment, amount: payment.amount || paiseToInput(total) }}
            onChange={setPayment}
          />
        ) : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Button label={t('bills.create')} onPress={() => submit(false)} loading={busy} />
        <Button
          variant="ghost"
          label={t('bills.createDraft')}
          onPress={() => submit(true)}
          disabled={busy}
        />
      </View>
    </Screen>
  );
}
