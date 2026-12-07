import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Medicine, PatientBrief, PharmacyOverview } from '@baari/api';
import { parseRupees } from '@baari/core';
import {
  AppText,
  Banner,
  Button,
  Card,
  ListRow,
  maxDeskWidth,
  Screen,
  SectionTitle,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { PaymentFields, type PaymentDraft } from '@/components/hms/payment-fields';
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

interface CartLine {
  medicine: Medicine;
  quantity: string;
}

/** Sell medicines: patient or walk-in, cart (FEFO batches picked on the server), payment. ?encounter= fills from a prescription. */
export default function Dispense() {
  const { encounter } = useLocalSearchParams<{ encounter?: string }>();
  const { clinicId, orgId } = useHms();
  const overview = useQuery({
    queryKey: ['pharmacy-overview', clinicId],
    enabled: !!encounter && !!clinicId,
    queryFn: () => api.getPharmacyOverview(clinicId),
  });
  const all = useQuery({
    queryKey: ['medicines', orgId, ''],
    enabled: !!encounter && !!orgId,
    queryFn: () => api.searchMedicines(orgId, '', 500),
  });
  if (encounter && (overview.isLoading || all.isLoading)) return <Loading />;
  const rx = overview.data?.pending_prescriptions.find((p) => p.encounter_id === encounter);
  return <DispenseForm key={encounter ?? 'new'} rx={rx} medicines={all.data ?? []} />;
}

function DispenseForm({
  rx,
  medicines,
}: {
  rx?: PharmacyOverview['pending_prescriptions'][number];
  medicines: Medicine[];
}) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { clinicId, orgId } = useHms();
  const [patient, setPatient] = useState<PatientBrief | null>(() => rx?.patient ?? null);
  const [walkIn, setWalkIn] = useState('');
  const [cart, setCart] = useState<CartLine[]>(() =>
    (rx?.items ?? []).flatMap((i) => {
      const m = medicines.find((x) => x.id === i.medicine_id);
      return m ? [{ medicine: m, quantity: String(i.quantity ?? 1) }] : [];
    }),
  );
  const [q, setQ] = useState('');
  const [discount, setDiscount] = useState('');
  const [collect, setCollect] = useState(true);
  const [payment, setPayment] = useState<PaymentDraft>({
    amount: '',
    method: 'cash',
    reference: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const search = useQuery({
    queryKey: ['medicines', orgId, q],
    enabled: q.trim().length > 0,
    queryFn: () => api.searchMedicines(orgId, q, 20),
  });

  const price = (m: Medicine) => m.batch_mrp_paise ?? m.mrp_paise ?? 0;
  const subtotal = cart.reduce((s, l) => s + price(l.medicine) * (Number(l.quantity) || 0), 0);
  const discountPaise = parseRupees(discount) ?? 0;
  const total = Math.max(0, subtotal - discountPaise);
  const missing = (rx?.items ?? []).filter((i) => !i.medicine_id);

  const add = (m: Medicine) => {
    setCart((c) =>
      c.some((l) => l.medicine.id === m.id) ? c : [...c, { medicine: m, quantity: '1' }],
    );
    setQ('');
  };

  const submit = async () => {
    setError(null);
    if (!patient && !walkIn.trim()) return setError(t('bills.needPatient'));
    if (!cart.length) return setError(t('pharmacy.cartEmpty'));
    const items = cart.map((l) => ({
      medicine_id: l.medicine.id,
      quantity: Math.round(Number(l.quantity)),
    }));
    if (items.some((i) => !(i.quantity > 0))) return setError(t('error.invalid_input'));
    const paid = collect ? parseRupees(payment.amount || paiseToInput(total)) : null;
    setBusy(true);
    try {
      const res = await api.dispenseMedicines(clinicId, {
        patient_id: patient?.id,
        customer_name: patient ? undefined : walkIn.trim(),
        encounter_id: rx?.encounter_id,
        items,
        discount_paise: discountPaise,
        payment:
          paid && paid > 0
            ? { amount_paise: paid, method: payment.method, reference: payment.reference }
            : undefined,
      });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['bills'] });
      void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
      router.replace(`/bills/${res.bill.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('pharmacy.dispenseTitle') }} />
      {rx ? <Banner tone="info">{t('pharmacy.fromRx', { no: rx.encounter_no })}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {patient ? (
        <PatientBanner
          patient={patient}
          right={rx ? null : <LinkButton label={t('hms.edit')} onPress={() => setPatient(null)} />}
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
          <PatientSearch onPick={setPatient} />
        </Card>
      )}
      {missing.length ? (
        <Banner tone="warning">
          {`${t('pharmacy.notInList')}: ${missing.map((i) => i.name).join(', ')}`}
        </Banner>
      ) : null}

      <SectionTitle>{t('pharmacy.cart')}</SectionTitle>
      {cart.length === 0 ? <AppText color="textMuted">{t('pharmacy.cartEmpty')}</AppText> : null}
      {cart.map((l) => {
        const qty = Number(l.quantity) || 0;
        const short = qty > l.medicine.stock;
        return (
          <Card key={l.medicine.id}>
            <Row>
              <View style={{ flex: 1, minWidth: 180 }}>
                <AppText variant="label">
                  {l.medicine.name}
                  {l.medicine.strength ? ` ${l.medicine.strength}` : ''}
                </AppText>
                <AppText variant="caption" color={short ? 'danger' : 'textMuted'}>
                  {`${t('pharmacy.inStock', { count: l.medicine.stock })} · ${inr(price(l.medicine))}`}
                </AppText>
              </View>
              <View style={{ width: 90 }}>
                <TextField
                  label={t('bills.qty')}
                  value={l.quantity}
                  onChangeText={(quantity) =>
                    setCart((c) =>
                      c.map((x) => (x.medicine.id === l.medicine.id ? { ...x, quantity } : x)),
                    )
                  }
                  keyboardType="number-pad"
                  maxLength={5}
                />
              </View>
              <AppText variant="label">{inr(price(l.medicine) * qty)}</AppText>
              <LinkButton
                label={t('hms.remove')}
                onPress={() => setCart((c) => c.filter((x) => x.medicine.id !== l.medicine.id))}
              />
            </Row>
          </Card>
        );
      })}

      <Card>
        <TextField
          label={`${t('hms.search')} · ${t('pharmacy.medicines')}`}
          value={q}
          onChangeText={setQ}
        />
        {(search.data ?? []).map((m) => (
          <ListRow
            key={m.id}
            title={`${m.name}${m.strength ? ` ${m.strength}` : ''}`}
            subtitle={
              m.stock > 0
                ? `${t('pharmacy.inStock', { count: m.stock })} · ${inr(price(m))}${m.generic_name ? ` · ${m.generic_name}` : ''}`
                : t('pharmacy.outOfStock')
            }
            onPress={m.stock > 0 ? () => add(m) : undefined}
          />
        ))}
      </Card>

      <Card>
        <Row>
          <AppText style={{ flex: 1 }}>{t('bills.subtotal')}</AppText>
          <AppText>{inr(subtotal)}</AppText>
        </Row>
        <View style={{ width: 160 }}>
          <TextField
            label={t('bills.discount')}
            value={discount}
            onChangeText={setDiscount}
            keyboardType="decimal-pad"
            maxLength={10}
          />
        </View>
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
      <Button label={t('pharmacy.complete')} onPress={submit} loading={busy} />
    </Screen>
  );
}
