import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LabOrder } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Card, maxDeskWidth, Screen, spacing, TextField } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { LinkButton, Row, StatusBadge, Table } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, inr, labTone, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Item = LabOrder['items'][number];

/** One lab order: collect sample, enter results per test (with normal ranges), print report. */
export default function LabOrderDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { can } = useHms();
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useQuery({ queryKey: ['lab-order', id], queryFn: () => api.getLabOrder(id) });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (order.isLoading) return <Loading />;
  if (!order.data) return <Banner tone="danger">{errorText(order.error)}</Banner>;
  const o = order.data;
  const tech = can('lab');

  const apply = (next: LabOrder) => {
    queryClient.setQueryData(['lab-order', id], next);
    void queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
  };
  const run = async (fn: () => Promise<LabOrder>) => {
    setBusy(true);
    setError(null);
    try {
      apply(await fn());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: o.order_no }} />
      <PatientBanner patient={o.patient} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <Row>
          <AppText variant="heading" style={{ flex: 1 }}>
            {o.is_urgent ? '⚡ ' : ''}
            {o.order_no} · {fmtDateTime(o.ordered_at)}
          </AppText>
          <StatusBadge label={t(`lab.status.${o.status}` as MessageKey)} tone={labTone(o.status)} />
        </Row>
        {o.doctor_name || o.ordered_by_name ? (
          <AppText color="textMuted">
            {t('lab.orderedBy', { name: o.doctor_name ?? o.ordered_by_name ?? '' })}
          </AppText>
        ) : null}
        {o.notes ? <AppText>{o.notes}</AppText> : null}
        {o.bill ? (
          <Row>
            <AppText color={o.bill.paid_paise < o.bill.total_paise ? 'warning' : 'success'}>
              {`${o.bill.bill_no} · ${inr(o.bill.total_paise)}${o.bill.paid_paise < o.bill.total_paise ? ` · ${t('lab.unpaid')}` : ''}`}
            </AppText>
            {can('billing') ? (
              <LinkButton
                label={t('hms.open')}
                onPress={() => router.push(`/bills/${o.bill!.id}`)}
              />
            ) : null}
          </Row>
        ) : null}
      </Card>
      <Row>
        {tech && o.status === 'ordered' ? (
          <Button
            label={t('lab.collect')}
            loading={busy}
            onPress={() => run(() => api.collectLabSample(o.id))}
          />
        ) : null}
        {o.items.some((i) => i.is_done) ? (
          <Button
            variant="secondary"
            label={`🖨️ ${t('lab.printReport')}`}
            onPress={() => router.push(`/print/lab/${o.id}`)}
          />
        ) : null}
        {(tech || can('setup')) && o.status !== 'completed' && o.status !== 'cancelled' ? (
          <Button
            variant="ghost"
            label={t('lab.cancelOrder')}
            disabled={busy}
            onPress={() => run(() => api.cancelLabOrder(o.id))}
          />
        ) : null}
      </Row>
      {o.items.map((item) =>
        tech && o.status !== 'cancelled' ? (
          <ResultEntry key={`${item.id}:${item.completed_at ?? ''}`} item={item} onSaved={apply} />
        ) : (
          <ResultView key={item.id} item={item} />
        ),
      )}
    </Screen>
  );
}

function paramsOf(item: Item) {
  return item.parameters?.length ? item.parameters : [{ name: item.name }];
}

function ResultEntry({ item, onSaved }: { item: Item; onSaved: (o: LabOrder) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const params = paramsOf(item);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      params.map((p) => [p.name, item.results?.find((r) => r.name === p.name)?.value ?? '']),
    ),
  );
  const [note, setNote] = useState(item.result_note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (done: boolean) => {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.saveLabResults(
          item.id,
          params.map((p) => ({ name: p.name, value: values[p.name]?.trim() ?? '' })),
          note,
          done,
        ),
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Row>
        <AppText variant="heading" style={{ flex: 1 }}>
          {item.name}
        </AppText>
        {item.is_done ? <StatusBadge label={t('lab.status.completed')} tone="success" /> : null}
      </Row>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {params.map((p) => {
        const r = item.results?.find((x) => x.name === p.name);
        const range =
          'ref_text' in p && p.ref_text
            ? p.ref_text
            : 'low' in p && (p.low != null || p.high != null)
              ? `${p.low ?? ''}–${p.high ?? ''}`
              : '';
        return (
          <Row key={p.name}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <AppText variant="label">{p.name}</AppText>
              <AppText variant="caption" color="textMuted">
                {[range, 'unit' in p ? p.unit : null].filter(Boolean).join(' ')}
              </AppText>
            </View>
            <View style={{ width: 140 }}>
              <TextField
                label={t('lab.result')}
                value={values[p.name] ?? ''}
                onChangeText={(v) => setValues((x) => ({ ...x, [p.name]: v }))}
                maxLength={60}
              />
            </View>
            {r?.flag ? (
              <AppText variant="label" color="danger">
                {t(`lab.flag.${r.flag}` as MessageKey)}
              </AppText>
            ) : null}
          </Row>
        );
      })}
      <TextField label={t('lab.resultNote')} value={note} onChangeText={setNote} maxLength={500} />
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <Button label={t('lab.saveResults')} loading={busy} onPress={() => save(true)} />
        {!item.is_done ? (
          <Button
            variant="ghost"
            label={t('hms.save')}
            disabled={busy}
            onPress={() => save(false)}
          />
        ) : null}
      </View>
    </Card>
  );
}

/** Read-only results table (also used on the printed report). */
function ResultView({ item }: { item: Item }) {
  const t = useT();
  return (
    <Card>
      <AppText variant="heading">{item.name}</AppText>
      {item.is_done && item.results?.length ? (
        <Table
          columns={[
            { label: t('lab.paramName'), flex: 2 },
            { label: t('lab.result'), flex: 1, align: 'right' },
            { label: t('lab.unit'), flex: 0.8 },
            { label: t('lab.refRange'), flex: 1.4 },
          ]}
          rows={item.results.map((r) => [
            r.name,
            <AppText key="v" variant={r.flag ? 'label' : 'body'} color={r.flag ? 'danger' : 'text'}>
              {`${r.value ?? ''}${r.flag ? ` ${r.flag}` : ''}`}
            </AppText>,
            r.unit ?? '',
            r.ref ?? '',
          ])}
        />
      ) : (
        <AppText color="textMuted">{t('lab.status.ordered')}</AppText>
      )}
      {item.result_note ? <AppText>{item.result_note}</AppText> : null}
    </Card>
  );
}
