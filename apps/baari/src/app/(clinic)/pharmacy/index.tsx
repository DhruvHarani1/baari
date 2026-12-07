import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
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
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { Grid, Row, Stat, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtDateTime, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Tab = 'rx' | 'medicines' | 'alerts';

/** Pharmacy home: prescriptions waiting, medicine list with stock, low-stock and expiry alerts. */
export default function Pharmacy() {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId, orgId } = useHms();
  const [tab, setTab] = useState<Tab>('rx');
  const [q, setQ] = useState('');
  const overview = useQuery({
    queryKey: ['pharmacy-overview', clinicId],
    enabled: !!clinicId,
    queryFn: () => api.getPharmacyOverview(clinicId),
  });
  const medicines = useQuery({
    queryKey: ['medicines', orgId, q],
    enabled: !!orgId && tab === 'medicines',
    queryFn: () => api.searchMedicines(orgId, q, 200),
  });
  const o = overview.data;

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('pharmacy.title') }} />
      <Row>
        <Button label={t('pharmacy.dispense')} onPress={() => router.push('/pharmacy/dispense')} />
        <Button
          variant="secondary"
          label={t('pharmacy.addMedicine')}
          onPress={() => router.push('/pharmacy/medicine/edit')}
        />
        <Button
          variant="secondary"
          label={t('purchase.open')}
          onPress={() => router.push('/pharmacy/purchases')}
        />
      </Row>
      {overview.error ? <Banner tone="danger">{errorText(overview.error)}</Banner> : null}
      {o ? (
        <Grid min={200}>
          <Stat
            label={t('pharmacy.medicines')}
            value={o.medicines_count}
            onPress={() => setTab('medicines')}
          />
          <Stat label={t('pharmacy.stockValue')} value={inr(o.stock_value_paise)} />
          <Stat
            label={t('pharmacy.lowStock')}
            value={o.low_stock.length}
            tone={o.low_stock.length ? 'warning' : 'neutral'}
            onPress={() => setTab('alerts')}
          />
          <Stat
            label={t('pharmacy.expiring')}
            value={o.expiring.length}
            tone={o.expiring.length ? 'danger' : 'neutral'}
            onPress={() => setTab('alerts')}
          />
        </Grid>
      ) : null}
      <Tabs
        tabs={[
          {
            value: 'rx',
            label: `${t('pharmacy.pendingRx')}${o ? ` (${o.pending_prescriptions.length})` : ''}`,
          },
          { value: 'medicines', label: t('pharmacy.medicines') },
          { value: 'alerts', label: t('pharmacy.lowStock') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {overview.isLoading ? <Loading /> : null}

      {tab === 'rx' && o ? (
        o.pending_prescriptions.length === 0 ? (
          <AppText color="textMuted">{t('pharmacy.noPendingRx')}</AppText>
        ) : (
          o.pending_prescriptions.map((rx) => (
            <Card key={rx.encounter_id}>
              <Row>
                <AppText variant="heading" style={{ flex: 1 }}>
                  {rx.patient.full_name} · {rx.patient.uhid}
                </AppText>
                <Button
                  label={t('pharmacy.dispenseRx')}
                  onPress={() => router.push(`/pharmacy/dispense?encounter=${rx.encounter_id}`)}
                />
              </Row>
              <AppText variant="caption" color="textMuted">
                {rx.encounter_no} · {rx.doctor_name ?? ''} · {fmtDateTime(rx.completed_at)}
              </AppText>
              {rx.items.map((i, n) => (
                <AppText key={n} color={i.medicine_id ? 'text' : 'textMuted'}>
                  {`• ${i.name}${i.frequency ? ` · ${i.frequency}` : ''}${i.duration_days ? ` · ${i.duration_days}d` : ''}${i.quantity ? ` · ×${i.quantity}` : ''}${i.medicine_id ? '' : ` (${t('pharmacy.notInList')})`}`}
                </AppText>
              ))}
            </Card>
          ))
        )
      ) : null}

      {tab === 'medicines' ? (
        <>
          <TextField label={t('hms.search')} value={q} onChangeText={setQ} />
          {medicines.isLoading ? <Loading /> : null}
          {(medicines.data ?? []).map((m) => (
            <ListRow
              key={m.id}
              title={`${m.name}${m.strength ? ` ${m.strength}` : ''}`}
              subtitle={[
                m.generic_name,
                t('pharmacy.inStock', { count: m.stock }),
                m.next_expiry ? t('pharmacy.expiryShort', { date: fmtDate(m.next_expiry) }) : null,
                (m.batch_mrp_paise ?? m.mrp_paise) ? inr(m.batch_mrp_paise ?? m.mrp_paise) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push(`/pharmacy/medicine/${m.id}`)}
            />
          ))}
          {medicines.data?.length === 0 ? (
            <AppText color="textMuted">{t('hms.none')}</AppText>
          ) : null}
        </>
      ) : null}

      {tab === 'alerts' && o ? (
        <>
          <SectionTitle>{t('pharmacy.lowStock')}</SectionTitle>
          {o.low_stock.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
          {o.low_stock.length ? (
            <Button
              variant="secondary"
              label={t('purchase.reorder')}
              onPress={() => router.push('/pharmacy/purchase/new?reorder=1')}
            />
          ) : null}
          {o.low_stock.map((m) => (
            <ListRow
              key={m.id}
              title={`${m.name}${m.strength ? ` ${m.strength}` : ''}`}
              subtitle={`${t('pharmacy.inStock', { count: m.stock })} · ${t('pharmacy.reorder')}: ${m.reorder_level}`}
              onPress={() => router.push(`/pharmacy/medicine/${m.id}`)}
            />
          ))}
          <SectionTitle>{t('pharmacy.expiring')}</SectionTitle>
          {o.expiring.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
          {o.expiring.map((b) => (
            <ListRow
              key={b.batch_id}
              title={`${b.medicine}${b.strength ? ` ${b.strength}` : ''}`}
              subtitle={`${t('pharmacy.batchNo')} ${b.batch_no} · ${t('pharmacy.expiryShort', { date: fmtDate(b.expiry_date) })} · ${b.quantity}`}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
