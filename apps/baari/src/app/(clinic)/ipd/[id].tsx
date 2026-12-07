import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DISCHARGE_TYPES,
  type Admission,
  type DischargeType,
  type NursingNoteKind,
} from '@baari/api';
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
  Sheet,
  spacing,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { LinkButton, Row, StatusBadge } from '@/components/hms/ui';
import { VitalsLine, VitalsSheet } from '@/components/hms/vitals-sheet';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { dayNumber, fmtDate, fmtDateTime, inr, useHms } from '@/lib/hms';
import { useServices } from '@/lib/hms-data';
import { useT } from '@/lib/i18n';

const NOTE_KINDS: NursingNoteKind[] = ['note', 'round', 'medication', 'procedure', 'handover'];
type SheetKind = 'note' | 'vitals' | 'transfer' | 'charge' | 'discharge' | null;

/** One admission: notes, vitals, bed history, charges, transfer, discharge. */
export default function AdmissionDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can } = useHms();
  const adm = useQuery({ queryKey: ['admission', id], queryFn: () => api.getAdmission(id) });
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (adm.isLoading) return <Loading />;
  if (!adm.data) return <Banner tone="danger">{errorText(adm.error)}</Banner>;
  const a = adm.data;
  const active = a.status === 'admitted';

  const refresh = async (next?: Admission) => {
    if (next) queryClient.setQueryData(['admission', id], next);
    else await queryClient.invalidateQueries({ queryKey: ['admission', id] });
    void queryClient.invalidateQueries({ queryKey: ['bed-board'] });
    void queryClient.invalidateQueries({ queryKey: ['admissions'] });
    void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
    if (a.bill) void queryClient.invalidateQueries({ queryKey: ['bill', a.bill.id] });
  };
  const done = (msg: string, next?: Admission) => {
    setSheet(null);
    setNotice(msg);
    void refresh(next);
  };

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      done(t('lab.status.cancelled'), await api.cancelAdmission(a.id));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const status = active
    ? { label: t('ipd.dayCount', { count: dayNumber(a.admitted_at) }), tone: 'warning' as const }
    : a.status === 'discharged'
      ? { label: t('ipd.discharged'), tone: 'success' as const }
      : { label: t('lab.status.cancelled'), tone: 'neutral' as const };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: a.admission_no }} />
      <PatientBanner
        patient={a.patient}
        right={
          <LinkButton
            label={t('hms.open')}
            onPress={() => router.push(`/patients/${a.patient_id}`)}
          />
        }
      />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <Row>
          <AppText variant="heading" style={{ flex: 1 }}>
            {a.admission_no}
            {a.bed ? ` · ${a.bed.ward} / ${a.bed.label}` : ''}
          </AppText>
          <StatusBadge label={status.label} tone={status.tone} />
        </Row>
        <AppText color="textMuted">
          {[
            t('ipd.admittedOn', { date: fmtDateTime(a.admitted_at) }),
            a.discharged_at ? t('ipd.dischargedOn', { date: fmtDateTime(a.discharged_at) }) : null,
            a.doctor_name,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
        {a.reason ? <AppText>{`${t('ipd.reason')}: ${a.reason}`}</AppText> : null}
        {a.provisional_diagnosis ? (
          <AppText>{`${t('ipd.provisionalDx')}: ${a.provisional_diagnosis}`}</AppText>
        ) : null}
        {a.final_diagnosis ? (
          <AppText>{`${t('ipd.finalDx')}: ${a.final_diagnosis}`}</AppText>
        ) : null}
        {a.attendant_name ? (
          <AppText color="textMuted">{`${t('ipd.attendant')}: ${a.attendant_name}${a.attendant_phone ? ` · ${a.attendant_phone}` : ''}`}</AppText>
        ) : null}
        {a.bill ? (
          <Row>
            <AppText color={a.bill.paid_paise < a.bill.total_paise ? 'warning' : 'success'}>
              {`${t('ipd.bill')}: ${a.bill.bill_no} · ${inr(a.bill.total_paise)} · ${t('bills.paidAmount')} ${inr(a.bill.paid_paise)}`}
            </AppText>
            {can('billing') ? (
              <LinkButton
                label={t('hms.open')}
                onPress={() => router.push(`/bills/${a.bill!.id}`)}
              />
            ) : null}
          </Row>
        ) : null}
      </Card>

      <Row>
        {active && can('ipd') ? (
          <Button label={t('ipd.addNote')} onPress={() => setSheet('note')} />
        ) : null}
        {active && can('vitals.write') ? (
          <Button
            variant="secondary"
            label={t('vitals.record')}
            onPress={() => setSheet('vitals')}
          />
        ) : null}
        {active && can('ipd') ? (
          <Button
            variant="secondary"
            label={t('ipd.transfer')}
            onPress={() => setSheet('transfer')}
          />
        ) : null}
        {active && can('billing') && a.bill?.status === 'draft' ? (
          <Button
            variant="secondary"
            label={t('ipd.addCharge')}
            onPress={() => setSheet('charge')}
          />
        ) : null}
        {active && can('ipd') ? (
          <Button
            variant="secondary"
            label={t('ipd.discharge')}
            onPress={() => setSheet('discharge')}
          />
        ) : null}
        {a.status === 'discharged' ? (
          <Button
            variant="secondary"
            label={`🖨️ ${t('ipd.printSummary')}`}
            onPress={() => router.push(`/print/discharge/${a.id}`)}
          />
        ) : null}
        {active && can('setup') ? (
          <Button
            variant="ghost"
            label={t('ipd.cancelAdmission')}
            disabled={busy}
            onPress={cancel}
          />
        ) : null}
      </Row>

      <SectionTitle>{t('ipd.notes')}</SectionTitle>
      {a.notes.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {a.notes.map((n) => (
        <Card key={n.id}>
          <AppText variant="caption" color="textMuted">
            {`${fmtDateTime(n.created_at)} · ${t(`ipd.noteKind.${n.kind}` as MessageKey)}${n.by ? ` · ${n.by}` : ''}`}
          </AppText>
          <AppText>{n.note}</AppText>
        </Card>
      ))}

      <SectionTitle>{t('vitals.title')}</SectionTitle>
      {a.vitals.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {a.vitals.map((v) => (
        <VitalsLine key={v.id} v={v} />
      ))}

      <SectionTitle>{t('ipd.stays')}</SectionTitle>
      {a.stays.map((s, i) => (
        <AppText key={i}>
          {`${s.ward} / ${s.bed} · ${fmtDateTime(s.from_at)} → ${s.to_at ? fmtDateTime(s.to_at) : '…'} · ${inr(s.daily_rate_paise)}/day`}
        </AppText>
      ))}

      <Sheet visible={sheet === 'note'} onClose={() => setSheet(null)} title={t('ipd.addNote')}>
        <NoteForm admissionId={a.id} onDone={() => done(t('hms.saved'))} />
      </Sheet>
      <VitalsSheet
        visible={sheet === 'vitals'}
        onClose={() => setSheet(null)}
        save={(data) => api.recordAdmissionVitals(a.id, data)}
        onSaved={() => done(t('hms.saved'))}
      />
      <Sheet
        visible={sheet === 'transfer'}
        onClose={() => setSheet(null)}
        title={t('ipd.transfer')}
      >
        {sheet === 'transfer' ? (
          <TransferForm
            admission={a}
            onDone={(next, bed) => done(t('ipd.transferred', { bed }), next)}
          />
        ) : null}
      </Sheet>
      <Sheet visible={sheet === 'charge'} onClose={() => setSheet(null)} title={t('ipd.addCharge')}>
        {sheet === 'charge' && a.bill ? (
          <ChargeForm billId={a.bill.id} onDone={() => done(t('hms.saved'))} />
        ) : null}
      </Sheet>
      <Sheet
        visible={sheet === 'discharge'}
        onClose={() => setSheet(null)}
        title={t('ipd.dischargeTitle')}
      >
        {sheet === 'discharge' ? (
          <DischargeForm admission={a} onDone={(next) => done(t('ipd.dischargedOk'), next)} />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function useSubmit() {
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

function NoteForm({ admissionId, onDone }: { admissionId: string; onDone: () => void }) {
  const t = useT();
  const { error, busy, submit } = useSubmit();
  const [kind, setKind] = useState<NursingNoteKind>('note');
  const [note, setNote] = useState('');
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <ChipGroup
        options={NOTE_KINDS.map((k) => ({ value: k, label: t(`ipd.noteKind.${k}` as MessageKey) }))}
        selected={[kind]}
        onToggle={setKind}
      />
      <TextField
        label={t('ipd.notes')}
        placeholder={t('ipd.notePlaceholder')}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={2000}
      />
      <Button
        label={t('hms.save')}
        loading={busy}
        disabled={!note.trim()}
        onPress={() =>
          submit(async () => {
            await api.addNursingNote(admissionId, note.trim(), kind);
            setNote('');
            onDone();
          })
        }
      />
    </>
  );
}

function TransferForm({
  admission,
  onDone,
}: {
  admission: Admission;
  onDone: (a: Admission, bed: string) => void;
}) {
  const t = useT();
  const { clinicId } = useHms();
  const { error, busy, submit } = useSubmit();
  const board = useQuery({
    queryKey: ['bed-board', clinicId],
    queryFn: () => api.getBedBoard(clinicId),
  });
  if (board.isLoading) return <Loading />;
  const free = (board.data ?? []).flatMap((w) =>
    w.is_active
      ? w.beds
          .filter((b) => b.is_active && b.status === 'available')
          .map((b) => ({ ...b, ward: w }))
      : [],
  );
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {free.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {free.map((b) => (
        <ListRow
          key={b.id}
          title={`${b.ward.name} / ${b.label}`}
          subtitle={`${inr(b.daily_rate_paise ?? b.ward.daily_rate_paise)}/day`}
          onPress={
            busy
              ? undefined
              : () => submit(async () => onDone(await api.transferBed(admission.id, b.id), b.label))
          }
        />
      ))}
    </>
  );
}

function ChargeForm({ billId, onDone }: { billId: string; onDone: () => void }) {
  const t = useT();
  const { orgId } = useHms();
  const services = useServices(orgId);
  const { error, busy, submit } = useSubmit();
  const [q, setQ] = useState('');
  const shown = (services.data ?? [])
    .filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 30);
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <TextField label={t('hms.search')} value={q} onChangeText={setQ} />
      {shown.map((s) => (
        <ListRow
          key={s.id}
          title={s.name}
          subtitle={`${t(`bills.category.${s.category}` as MessageKey)} · ${inr(s.price_paise)}`}
          onPress={
            busy
              ? undefined
              : () =>
                  submit(async () => {
                    await api.addBillItem(billId, {
                      service_id: s.id,
                      description: s.name,
                      category: s.category,
                      quantity: 1,
                      unit_price_paise: s.price_paise,
                      tax_rate: Number(s.tax_rate),
                    });
                    onDone();
                  })
          }
        />
      ))}
    </>
  );
}

function DischargeForm({
  admission,
  onDone,
}: {
  admission: Admission;
  onDone: (a: Admission) => void;
}) {
  const t = useT();
  const { can } = useHms();
  const { error, busy, submit } = useSubmit();
  const [type, setType] = useState<DischargeType>('recovered');
  const [finalize, setFinalize] = useState(true);
  const [f, setF] = useState({
    final_diagnosis: admission.provisional_diagnosis ?? '',
    course: '',
    treatment: '',
    condition: '',
    medications: '',
    advice: '',
    follow_up_date: '',
  });
  const field = (key: keyof typeof f, label: MessageKey, multiline = true) => (
    <TextField
      label={t(label)}
      value={f[key]}
      onChangeText={(v) => setF((x) => ({ ...x, [key]: v }))}
      multiline={multiline}
      maxLength={key === 'follow_up_date' ? 10 : 3000}
    />
  );
  return (
    <View style={{ gap: spacing.sm }}>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {field('final_diagnosis', 'ipd.finalDx', false)}
      <ChipGroup
        label={t('ipd.dischargeType')}
        options={DISCHARGE_TYPES.map((d) => ({
          value: d,
          label: t(`ipd.dischargeType.${d}` as MessageKey),
        }))}
        selected={[type]}
        onToggle={setType}
      />
      {field('course', 'ipd.course')}
      {field('treatment', 'ipd.treatment')}
      {field('condition', 'ipd.condition')}
      {field('medications', 'ipd.medications')}
      {field('advice', 'ipd.advice')}
      {field('follow_up_date', 'opd.followUp', false)}
      {can('billing') ? (
        <ToggleRow label={t('bills.finalize')} value={finalize} onChange={setFinalize} />
      ) : null}
      <Button
        label={t('ipd.discharge')}
        loading={busy}
        onPress={() =>
          submit(async () => {
            if (f.follow_up_date && !/^\d{4}-\d{2}-\d{2}$/.test(f.follow_up_date))
              throw new Error('invalid_input');
            const data = Object.fromEntries(
              Object.entries(f)
                .filter(([, v]) => v.trim())
                .map(([k, v]) => [k, v.trim()]),
            );
            onDone(
              await api.dischargePatient(
                admission.id,
                { ...data, discharge_type: type },
                finalize && can('billing'),
              ),
            );
          })
        }
      />
      <AppText variant="caption" color="textMuted">
        {fmtDate(admission.admitted_at)} → {fmtDate(new Date().toISOString())}
      </AppText>
    </View>
  );
}
