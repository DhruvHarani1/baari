import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { EncounterDetail, PrescriptionItem } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  colors,
  maxDeskWidth,
  radius,
  Screen,
  SectionTitle,
  spacing,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { LabOrderSheet } from '@/components/hms/lab-order-sheet';
import { MedicineInput } from '@/components/hms/medicine-input';
import { PatientBanner } from '@/components/hms/patient-banner';
import { LinkButton, Row } from '@/components/hms/ui';
import { VitalsLine, VitalsSheet } from '@/components/hms/vitals-sheet';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, fmtDateTime, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const FREQUENCIES = ['1-0-1', '1-0-0', '0-0-1', '1-1-1', '0-1-0', '1-1-1-1', 'SOS', 'Once'];
const TIMINGS = ['after', 'before', 'empty', 'bedtime'] as const;
const FOLLOW_UPS = [3, 5, 7, 15, 30];

type RxRow = PrescriptionItem & { key: string };
const newRow = (): RxRow => ({
  key: Math.random().toString(36).slice(2),
  name: '',
  frequency: '1-0-1',
  duration_days: 5,
});

/** The doctor's consultation screen: vitals, notes, prescription, lab orders, follow-up. */
export default function Consultation() {
  const errorText = useErrorText();
  const { id } = useLocalSearchParams<{ id: string }>();
  const enc = useQuery({ queryKey: ['encounter', id], queryFn: () => api.getEncounter(id) });
  if (enc.isLoading) return <Loading />;
  if (!enc.data) return <Banner tone="danger">{errorText(enc.error)}</Banner>;
  // Remount when the status changes so the form starts from the stored values.
  return <ConsultationBody key={`${enc.data.id}:${enc.data.status}`} e={enc.data} />;
}

function ConsultationBody({ e }: { e: EncounterDetail }) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const { today, can } = useHms();
  const [form, setForm] = useState(() => ({
    chief_complaint: e.chief_complaint ?? '',
    history: e.history ?? '',
    examination: e.examination ?? '',
    diagnosis: e.diagnosis ?? '',
    notes: e.notes ?? '',
    advice: e.advice ?? '',
    follow_up_date: e.follow_up_date ?? '',
  }));
  const [rx, setRx] = useState<RxRow[]>(() =>
    e.prescription.map((i) => ({ ...i, key: i.id ?? Math.random().toString(36) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'complete' | null>(null);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);

  const editable = e.can_write && e.status === 'open';
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['encounter', e.id] });
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setRow = (key: string, patch: Partial<RxRow>) =>
    setRx((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const save = async (complete: boolean) => {
    setBusy(complete ? 'complete' : 'save');
    setError(null);
    setNotice(null);
    try {
      const prescription = rx.filter((r) => r.name.trim()).map(({ key: _key, id: _id, ...r }) => r);
      await api.saveEncounter(
        e.id,
        { ...form, follow_up_date: form.follow_up_date || null, prescription },
        complete,
      );
      setNotice(t(complete ? 'opd.completed' : 'hms.saved'));
      await refresh();
      void queryClient.invalidateQueries({ queryKey: ['encounters'] });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const reopen = async () => {
    try {
      await api.setEncounterStatus(e.id, 'open');
      await refresh();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const notesCol = (
    <View style={{ flex: 1, gap: spacing.md }}>
      <TextField
        label={t('opd.complaint')}
        value={form.chief_complaint}
        onChangeText={set('chief_complaint')}
        maxLength={1000}
      />
      <TextField
        label={t('opd.history')}
        value={form.history}
        onChangeText={set('history')}
        maxLength={4000}
      />
      <TextField
        label={t('opd.examination')}
        value={form.examination}
        onChangeText={set('examination')}
        maxLength={4000}
      />
      <TextField
        label={t('opd.diagnosis')}
        value={form.diagnosis}
        onChangeText={set('diagnosis')}
        maxLength={1000}
      />
      <TextField
        label={t('opd.advice')}
        value={form.advice}
        onChangeText={set('advice')}
        maxLength={2000}
      />
      <TextField
        label={t('opd.notes')}
        value={form.notes}
        onChangeText={set('notes')}
        maxLength={4000}
      />
      <ChipGroup
        label={t('opd.followUpIn')}
        options={FOLLOW_UPS.map((d) => ({
          value: addDays(today, d),
          label: t('opd.followUpDays', { days: d }),
        }))}
        selected={form.follow_up_date ? [form.follow_up_date] : []}
        onToggle={(v) => set('follow_up_date')(v === form.follow_up_date ? '' : v)}
      />
      <TextField
        label={t('opd.followUp')}
        value={form.follow_up_date}
        onChangeText={set('follow_up_date')}
        maxLength={10}
      />
    </View>
  );

  const rxCol = (
    <View style={{ flex: 1, gap: spacing.md }}>
      <SectionTitle>{t('opd.prescription')}</SectionTitle>
      {rx.map((r, i) => (
        <View key={r.key} style={styles.rxRow}>
          <Row>
            <AppText variant="heading">{i + 1}.</AppText>
            <View style={{ flex: 1, minWidth: 200 }}>
              <MedicineInput
                label={t('opd.medicine')}
                value={r.name}
                onChange={(name) => setRow(r.key, { name, medicine_id: null })}
                onPick={(m) =>
                  setRow(r.key, {
                    name: [m.name, m.strength].filter(Boolean).join(' '),
                    medicine_id: m.id,
                  })
                }
              />
            </View>
            <LinkButton
              label={t('hms.remove')}
              onPress={() => setRx((rows) => rows.filter((x) => x.key !== r.key))}
            />
          </Row>
          <ChipGroup
            label={t('opd.frequency')}
            options={FREQUENCIES.map((f) => ({ value: f, label: f }))}
            selected={r.frequency ? [r.frequency] : []}
            onToggle={(f) => setRow(r.key, { frequency: f })}
          />
          <ChipGroup
            label={t('opd.timing')}
            options={TIMINGS.map((x) => ({
              value: t(`opd.timing.${x}` as MessageKey),
              label: t(`opd.timing.${x}` as MessageKey),
            }))}
            selected={r.timing ? [r.timing] : []}
            onToggle={(x) => setRow(r.key, { timing: x === r.timing ? null : x })}
          />
          <Row>
            <View style={{ width: 110 }}>
              <TextField
                label={t('opd.duration')}
                value={r.duration_days ? String(r.duration_days) : ''}
                onChangeText={(v) =>
                  setRow(r.key, { duration_days: v ? Number(v.replace(/\D/g, '')) || null : null })
                }
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
            <View style={{ width: 110 }}>
              <TextField
                label={t('opd.dose')}
                value={r.dose ?? ''}
                onChangeText={(v) => setRow(r.key, { dose: v })}
                maxLength={50}
              />
            </View>
            <View style={{ flex: 1, minWidth: 160 }}>
              <TextField
                label={t('opd.instructions')}
                value={r.instructions ?? ''}
                onChangeText={(v) => setRow(r.key, { instructions: v })}
                maxLength={300}
              />
            </View>
          </Row>
        </View>
      ))}
      <Button
        variant="secondary"
        label={t('opd.addMedicine')}
        onPress={() => setRx((rows) => [...rows, newRow()])}
      />
    </View>
  );

  const readOnly = (
    <Card>
      {[
        ['opd.complaint', e.chief_complaint],
        ['opd.history', e.history],
        ['opd.examination', e.examination],
        ['opd.diagnosis', e.diagnosis],
        ['opd.advice', e.advice],
        ['opd.notes', e.notes],
      ].map(([k, v]) =>
        v ? (
          <View key={k}>
            <AppText variant="caption" color="textMuted">
              {t(k as MessageKey)}
            </AppText>
            <AppText>{v}</AppText>
          </View>
        ) : null,
      )}
      {e.prescription.length ? (
        <>
          <AppText variant="heading">{t('opd.prescription')}</AppText>
          {e.prescription.map((i, n) => (
            <AppText key={i.id ?? n}>
              {n + 1}.{' '}
              {[
                i.name,
                i.dose,
                i.frequency,
                i.timing,
                i.duration_days ? `× ${i.duration_days}d` : null,
                i.instructions,
              ]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          ))}
        </>
      ) : null}
      {e.follow_up_date ? (
        <AppText>
          {t('opd.followUp').replace(/ \(.*\)/, '')}: {fmtDate(e.follow_up_date)}
        </AppText>
      ) : null}
    </Card>
  );

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: `${e.encounter_no} · ${e.patient.full_name}` }} />
      <PatientBanner
        patient={e.patient}
        right={
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Badge
              label={t(`opd.status.${e.status}` as MessageKey)}
              tone={
                e.status === 'completed' ? 'success' : e.status === 'open' ? 'warning' : 'neutral'
              }
            />
            <AppText variant="caption" color="textMuted">
              {fmtDateTime(e.started_at)} · {e.doctor_name ?? ''}
            </AppText>
          </View>
        }
      />
      {!e.can_write ? <Banner tone="info">{t('opd.readOnly')}</Banner> : null}
      {e.can_write && !e.doctor_id ? <Banner tone="warning">{t('opd.noDoctor')}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      <Card>
        <Row>
          <AppText variant="heading" style={{ flex: 1 }}>
            {t('vitals.title')}
          </AppText>
          {can('vitals.write') ? (
            <LinkButton label={t('vitals.record')} onPress={() => setVitalsOpen(true)} />
          ) : null}
        </Row>
        {e.vitals ? (
          <VitalsLine v={e.vitals} />
        ) : (
          <AppText color="textMuted">{t('vitals.none')}</AppText>
        )}
      </Card>

      {editable ? (
        <View style={[styles.cols, wide && { flexDirection: 'row' }]}>
          {notesCol}
          {rxCol}
        </View>
      ) : (
        readOnly
      )}

      {e.lab_orders.length ? (
        <Card>
          <AppText variant="heading">{t('lab.title')}</AppText>
          {e.lab_orders.map((o) => (
            <Row key={o.id}>
              <AppText style={{ flex: 1 }}>
                {o.order_no} · {o.tests.join(', ')}
              </AppText>
              <Badge
                label={t(`lab.status.${o.status}` as MessageKey)}
                tone={o.status === 'completed' ? 'success' : 'warning'}
              />
              <LinkButton label={t('hms.open')} onPress={() => router.push(`/lab/${o.id}`)} />
            </Row>
          ))}
        </Card>
      ) : null}

      <Row>
        {editable ? (
          <>
            <Button
              label={t('opd.complete')}
              onPress={() => save(true)}
              loading={busy === 'complete'}
              disabled={!!busy}
            />
            <Button
              variant="secondary"
              label={t('opd.saveDraft')}
              onPress={() => save(false)}
              loading={busy === 'save'}
              disabled={!!busy}
            />
          </>
        ) : null}
        {e.can_write ? (
          <Button variant="secondary" label={t('opd.orderLab')} onPress={() => setLabOpen(true)} />
        ) : null}
        {e.status === 'completed' ? (
          <Button
            variant="secondary"
            label={`🖨️ ${t('opd.printRx')}`}
            onPress={() => router.push(`/print/prescription/${e.id}`)}
          />
        ) : null}
        {e.status === 'completed' && e.can_write ? (
          <Button variant="ghost" label={t('opd.reopen')} onPress={reopen} />
        ) : null}
        <Button
          variant="ghost"
          label={t('patients.tab.overview')}
          onPress={() => router.push(`/patients/${e.patient_id}`)}
        />
      </Row>

      {e.previous.length ? (
        <>
          <SectionTitle>{t('opd.lastVisits')}</SectionTitle>
          {e.previous.map((p) => (
            <Card key={p.id}>
              <AppText variant="label">
                {fmtDate(p.started_at)} · {p.doctor_name ?? ''}
              </AppText>
              {p.diagnosis ? <AppText>{p.diagnosis}</AppText> : null}
              {p.prescription?.length ? (
                <AppText variant="caption" color="textMuted">
                  Rx: {p.prescription.join(', ')}
                </AppText>
              ) : null}
              <LinkButton label={t('hms.open')} onPress={() => router.push(`/opd/${p.id}`)} />
            </Card>
          ))}
        </>
      ) : null}

      <VitalsSheet
        visible={vitalsOpen}
        onClose={() => setVitalsOpen(false)}
        save={(data) => api.recordVitals(e.patient_id, data, e.id)}
        onSaved={refresh}
      />
      <LabOrderSheet
        visible={labOpen}
        onClose={() => setLabOpen(false)}
        patientId={e.patient_id}
        encounterId={e.id}
        onOrdered={(no) => {
          setNotice(t('opd.labOrdered', { order: no }));
          void refresh();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cols: { gap: spacing.xl },
  rxRow: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
