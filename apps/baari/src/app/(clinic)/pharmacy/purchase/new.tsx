import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Medicine, PharmacyOverview } from '@baari/api';
import { parseRupees } from '@baari/core';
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
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

interface Line {
  key: string;
  medicine: { id: string; name: string };
  batch_no: string;
  expiry: string;
  qty: string;
  cost: string;
  mrp: string;
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const label = (m: { name: string; strength?: string | null }) =>
  `${m.name}${m.strength ? ` ${m.strength}` : ''}`;

/** Receive a supplier invoice. ?reorder=1 starts with every low-stock medicine. */
export default function NewPurchase() {
  const { reorder } = useLocalSearchParams<{ reorder?: string }>();
  const { clinicId } = useHms();
  const overview = useQuery({
    queryKey: ['pharmacy-overview', clinicId],
    enabled: !!reorder && !!clinicId,
    queryFn: () => api.getPharmacyOverview(clinicId),
  });
  if (reorder && overview.isLoading) return <Loading />;
  return (
    <PurchaseForm
      key={reorder ? 'reorder' : 'new'}
      low={reorder ? overview.data?.low_stock : undefined}
    />
  );
}

function PurchaseForm({ low }: { low?: PharmacyOverview['low_stock'] }) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { orgId } = useHms();
  const suppliers = useQuery({
    queryKey: ['suppliers', orgId],
    enabled: !!orgId,
    queryFn: () => api.listSuppliers(orgId),
  });
  const [supplier, setSupplier] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [paid, setPaid] = useState('');
  const [lines, setLines] = useState<Line[]>(() =>
    (low ?? []).map((m) => ({
      key: m.id,
      medicine: { id: m.id, name: label(m) },
      batch_no: '',
      expiry: '',
      qty: String(Math.max(1, m.reorder_level * 2 - m.stock)),
      cost: '',
      mrp: '',
    })),
  );
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const search = useQuery({
    queryKey: ['medicines', orgId, q],
    enabled: q.trim().length > 0,
    queryFn: () => api.searchMedicines(orgId, q, 20),
  });

  const amount = (l: Line) => (parseRupees(l.cost) ?? 0) * (Number(l.qty) || 0);
  const total = lines.reduce((s, l) => s + amount(l), 0);
  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const add = (m: Medicine) => {
    setLines((ls) => [
      ...ls,
      {
        key: `${m.id}:${ls.length}`,
        medicine: { id: m.id, name: label(m) },
        batch_no: '',
        expiry: '',
        qty: '',
        cost: '',
        mrp: m.mrp_paise != null ? paiseToInput(m.mrp_paise) : '',
      },
    ]);
    setQ('');
  };

  const save = async () => {
    setError(null);
    if (!supplier) return setError(t('purchase.noSuppliers'));
    const items = lines.map((l) => ({
      medicine_id: l.medicine.id,
      batch_no: l.batch_no.trim(),
      expiry_date: l.expiry.trim(),
      quantity: Math.round(Number(l.qty)),
      cost_paise: parseRupees(l.cost),
      mrp_paise: l.mrp.trim() ? parseRupees(l.mrp) : undefined,
    }));
    if (
      !items.length ||
      items.some(
        (i) =>
          !i.batch_no ||
          !isoDate.test(i.expiry_date) ||
          !(i.quantity > 0) ||
          i.cost_paise == null ||
          i.mrp_paise === null,
      ) ||
      (invoiceDate.trim() && !isoDate.test(invoiceDate.trim()))
    )
      return setError(t('error.invalid_input'));
    const paidPaise = paid.trim() ? parseRupees(paid) : 0;
    if (paidPaise == null) return setError(t('error.invalid_input'));
    setBusy(true);
    try {
      const p = await api.createPurchase(orgId, {
        supplier_id: supplier,
        invoice_no: invoiceNo.trim() || undefined,
        invoice_date: invoiceDate.trim() || undefined,
        paid_paise: paidPaise,
        items: items.map((i) => ({
          ...i,
          cost_paise: i.cost_paise!,
          mrp_paise: i.mrp_paise ?? undefined,
        })),
      });
      for (const k of ['purchases', 'suppliers', 'pharmacy-overview', 'medicines', 'medicine'])
        void queryClient.invalidateQueries({ queryKey: [k] });
      router.replace(`/pharmacy/purchase/${p.id}?saved=1`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const active = (suppliers.data ?? []).filter((s) => s.is_active);
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('purchase.new') }} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {suppliers.isLoading ? <Loading /> : null}
      {suppliers.data && !active.length ? (
        <Banner tone="warning">{t('purchase.noSuppliers')}</Banner>
      ) : null}
      <ChipGroup
        label={t('purchase.supplier')}
        options={active.map((s) => ({ value: s.id, label: s.name }))}
        selected={[supplier]}
        onToggle={setSupplier}
      />
      <LinkButton
        label={t('purchase.addSupplier')}
        onPress={() => router.push('/pharmacy/suppliers')}
      />
      <Row>
        <View style={{ flex: 1, minWidth: 180 }}>
          <TextField
            label={t('purchase.invoiceNo')}
            value={invoiceNo}
            onChangeText={setInvoiceNo}
            maxLength={60}
          />
        </View>
        <View style={{ flex: 1, minWidth: 180 }}>
          <TextField
            label={t('purchase.invoiceDate')}
            value={invoiceDate}
            onChangeText={setInvoiceDate}
            maxLength={10}
          />
        </View>
      </Row>

      <SectionTitle>{t('purchase.lines')}</SectionTitle>
      {lines.map((l) => (
        <Card key={l.key}>
          <Row>
            <AppText variant="label" style={{ flex: 1 }}>
              {l.medicine.name}
            </AppText>
            <AppText variant="label">{inr(amount(l))}</AppText>
            <LinkButton
              label={t('hms.remove')}
              onPress={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
            />
          </Row>
          <Row>
            <View style={{ width: 140 }}>
              <TextField
                label={t('purchase.batch')}
                value={l.batch_no}
                onChangeText={(batch_no) => update(l.key, { batch_no })}
                autoCapitalize="characters"
                maxLength={40}
              />
            </View>
            <View style={{ width: 140 }}>
              <TextField
                label={t('purchase.col.expiry')}
                placeholder="YYYY-MM-DD"
                value={l.expiry}
                onChangeText={(expiry) => update(l.key, { expiry })}
                maxLength={10}
              />
            </View>
            <View style={{ width: 90 }}>
              <TextField
                label={t('purchase.qty')}
                value={l.qty}
                onChangeText={(qty) => update(l.key, { qty })}
                keyboardType="number-pad"
                maxLength={6}
              />
            </View>
            <View style={{ width: 120 }}>
              <TextField
                label={t('purchase.cost')}
                value={l.cost}
                onChangeText={(cost) => update(l.key, { cost })}
                keyboardType="decimal-pad"
                maxLength={10}
              />
            </View>
            <View style={{ width: 110 }}>
              <TextField
                label={t('purchase.mrp')}
                value={l.mrp}
                onChangeText={(mrp) => update(l.key, { mrp })}
                keyboardType="decimal-pad"
                maxLength={10}
              />
            </View>
          </Row>
        </Card>
      ))}
      <TextField label={t('purchase.addLine')} value={q} onChangeText={setQ} />
      {(search.data ?? []).map((m) => (
        <ListRow
          key={m.id}
          title={label(m)}
          subtitle={t('pharmacy.inStock', { count: m.stock })}
          onPress={() => add(m)}
        />
      ))}
      <Row>
        <AppText variant="heading" style={{ flex: 1 }}>
          {`${t('purchase.total')}: ${inr(total)}`}
        </AppText>
        <View style={{ width: 160 }}>
          <TextField
            label={t('purchase.paidNow')}
            value={paid}
            onChangeText={setPaid}
            keyboardType="decimal-pad"
            maxLength={12}
          />
        </View>
      </Row>
      <Button label={t('purchase.save')} loading={busy} onPress={save} />
    </Screen>
  );
}
