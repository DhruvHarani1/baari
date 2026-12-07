import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StockBatch } from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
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
import { LinkButton, Row, Table } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtDateTime, inr, paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const blankReceive = {
  batch_no: '',
  expiry_date: '',
  quantity: '',
  mrp: '',
  cost: '',
  supplier: '',
};

/** One medicine: stock by batch, history, receive stock, adjust or write off a batch. */
export default function MedicineDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { today, can } = useHms();
  const { id } = useLocalSearchParams<{ id: string }>();
  const med = useQuery({ queryKey: ['medicine', id], queryFn: () => api.getMedicineDetail(id) });
  const [sheet, setSheet] = useState<'receive' | StockBatch | null>(null);
  const [rec, setRec] = useState(blankReceive);
  const [adj, setAdj] = useState({ delta: '', reason: '' });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (med.isLoading) return <Loading />;
  if (!med.data) return <Banner tone="danger">{errorText(med.error)}</Banner>;
  const m = med.data;
  const pharmacist = can('pharmacy');

  const run = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setSheet(null);
      setNotice(success);
      await queryClient.invalidateQueries({ queryKey: ['medicine', id] });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-overview'] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const receive = () => {
    const quantity = Math.round(Number(rec.quantity));
    const mrp = parseRupees(rec.mrp || paiseToInput(m.mrp_paise));
    if (
      !rec.batch_no.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(rec.expiry_date) ||
      !(quantity > 0) ||
      !mrp
    ) {
      return setError(t('error.invalid_input'));
    }
    void run(
      () =>
        api.receiveStock(m.id, {
          batch_no: rec.batch_no.trim(),
          expiry_date: rec.expiry_date,
          quantity,
          mrp_paise: mrp,
          cost_paise: parseRupees(rec.cost) ?? undefined,
          supplier: rec.supplier.trim() || undefined,
        }),
      t('pharmacy.received'),
    );
  };

  const batch = sheet && sheet !== 'receive' ? sheet : null;

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: m.name }} />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error && !sheet ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <Row>
          <AppText variant="title" style={{ flex: 1 }}>
            {m.name}
            {m.strength ? ` ${m.strength}` : ''}
          </AppText>
          {pharmacist ? (
            <LinkButton
              label={t('hms.edit')}
              onPress={() => router.push(`/pharmacy/medicine/edit?id=${m.id}`)}
            />
          ) : null}
        </Row>
        <AppText color="textMuted">
          {[
            t(`pharmacy.form.${m.form}` as MessageKey),
            m.generic_name,
            m.manufacturer,
            m.mrp_paise ? `MRP ${inr(m.mrp_paise)}` : null,
            m.tax_rate ? `GST ${Number(m.tax_rate)}%` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
        <AppText variant="heading" color={m.stock <= m.reorder_level ? 'warning' : 'text'}>
          {t('pharmacy.inStock', { count: m.stock })}
        </AppText>
      </Card>
      {pharmacist ? (
        <Row>
          <Button
            label={t('pharmacy.receive')}
            onPress={() => {
              setRec({ ...blankReceive, mrp: paiseToInput(m.mrp_paise) });
              setError(null);
              setSheet('receive');
            }}
          />
        </Row>
      ) : null}

      <SectionTitle>{t('pharmacy.batches')}</SectionTitle>
      {m.batches.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {m.batches.length ? (
        <Table
          columns={[
            { label: t('pharmacy.batchNo'), flex: 1.2 },
            { label: t('pharmacy.expiry').replace(/ \(.*\)/, ''), flex: 1 },
            { label: t('pharmacy.stock'), flex: 0.7, align: 'right' },
            { label: 'MRP', flex: 0.8, align: 'right' },
            { label: '', flex: 0.8, align: 'right' },
          ]}
          rows={m.batches.map((b) => [
            b.batch_no,
            <AppText key="e" color={b.expiry_date < today ? 'danger' : 'text'}>
              {fmtDate(b.expiry_date)}
            </AppText>,
            String(b.quantity),
            inr(b.mrp_paise),
            pharmacist && b.quantity > 0 ? (
              <LinkButton
                key="a"
                label={t('pharmacy.adjust')}
                onPress={() => {
                  setAdj({ delta: '', reason: '' });
                  setError(null);
                  setSheet(b);
                }}
              />
            ) : (
              ''
            ),
          ])}
        />
      ) : null}

      <SectionTitle>{t('pharmacy.movements')}</SectionTitle>
      {m.movements.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {m.movements.map((mv, i) => (
        <Row key={i}>
          <AppText style={{ flex: 1 }}>
            {fmtDateTime(mv.created_at)} · {t(`pharmacy.movement.${mv.type}` as MessageKey)}
            {mv.batch_no ? ` · ${mv.batch_no}` : ''}
            {mv.note ? ` · ${mv.note}` : ''}
          </AppText>
          <AppText variant="label" color={mv.quantity < 0 ? 'danger' : 'success'}>
            {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
          </AppText>
        </Row>
      ))}

      <Sheet
        visible={sheet === 'receive'}
        onClose={() => setSheet(null)}
        title={t('pharmacy.receiveTitle')}
      >
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <TextField
          label={t('pharmacy.batchNo')}
          value={rec.batch_no}
          onChangeText={(batch_no) => setRec((r) => ({ ...r, batch_no }))}
          maxLength={40}
        />
        <TextField
          label={t('pharmacy.expiry')}
          value={rec.expiry_date}
          onChangeText={(expiry_date) => setRec((r) => ({ ...r, expiry_date }))}
          placeholder="2027-12-31"
          maxLength={10}
        />
        <TextField
          label={t('pharmacy.quantity')}
          value={rec.quantity}
          onChangeText={(quantity) => setRec((r) => ({ ...r, quantity }))}
          keyboardType="number-pad"
          maxLength={7}
        />
        <TextField
          label={t('pharmacy.mrp')}
          value={rec.mrp}
          onChangeText={(mrp) => setRec((r) => ({ ...r, mrp }))}
          keyboardType="decimal-pad"
          maxLength={10}
        />
        <TextField
          label={t('pharmacy.cost')}
          value={rec.cost}
          onChangeText={(cost) => setRec((r) => ({ ...r, cost }))}
          keyboardType="decimal-pad"
          maxLength={10}
        />
        <TextField
          label={t('pharmacy.supplier')}
          value={rec.supplier}
          onChangeText={(supplier) => setRec((r) => ({ ...r, supplier }))}
          maxLength={120}
        />
        <Button label={t('hms.save')} onPress={receive} loading={busy} />
      </Sheet>

      <Sheet visible={!!batch} onClose={() => setSheet(null)} title={t('pharmacy.adjustTitle')}>
        {batch ? (
          <>
            <AppText color="textMuted">
              {`${t('pharmacy.batchNo')} ${batch.batch_no} · ${t('pharmacy.inStock', { count: batch.quantity })}`}
            </AppText>
            {error ? <Banner tone="danger">{error}</Banner> : null}
            <TextField
              label={t('pharmacy.adjustDelta')}
              value={adj.delta}
              onChangeText={(delta) => setAdj((a) => ({ ...a, delta }))}
              keyboardType="numbers-and-punctuation"
              maxLength={7}
            />
            <TextField
              label={t('pharmacy.adjustReason')}
              value={adj.reason}
              onChangeText={(reason) => setAdj((a) => ({ ...a, reason }))}
              maxLength={200}
            />
            <Button
              label={t('hms.save')}
              loading={busy}
              disabled={
                !Number.isInteger(Number(adj.delta)) ||
                Number(adj.delta) === 0 ||
                !adj.reason.trim()
              }
              onPress={() =>
                run(
                  () => api.adjustStock(batch.id, Number(adj.delta), adj.reason.trim()),
                  t('hms.saved'),
                )
              }
            />
            <Button
              variant="ghost"
              label={t('pharmacy.writeOff')}
              disabled={busy}
              onPress={() =>
                run(
                  () => api.adjustStock(batch.id, -batch.quantity, t('pharmacy.expired'), 'expire'),
                  t('hms.saved'),
                )
              }
            />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
