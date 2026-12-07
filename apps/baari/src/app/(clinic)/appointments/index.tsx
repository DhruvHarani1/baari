import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Appointment, AppointmentStatus, PatientBrief } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  maxDeskWidth,
  Screen,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { DayNav, LinkButton, Row, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtTime, istParts, istTimestamp, useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const tone = (s: AppointmentStatus) =>
  s === 'completed'
    ? 'success'
    : s === 'cancelled' || s === 'no_show'
      ? 'neutral'
      : s === 'booked'
        ? 'warning'
        : 'danger';

/** Day view of appointments with desk actions; book or reschedule in a sheet. ?patient= opens booking. */
export default function Appointments() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const queryClient = useQueryClient();
  const { patient: patientParam, book } = useLocalSearchParams<{
    patient?: string;
    book?: string;
  }>();
  const { clinicId, today, can } = useHms();
  const doctors = useClinicDoctors(clinicId);
  const [date, setDate] = useState(today);
  const [doctor, setDoctor] = useState<string | null>(null);
  const [editing, setEditing] = useState<Appointment | 'new' | null>(
    patientParam || book ? 'new' : null,
  );
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['appointments', clinicId, date, doctor],
    enabled: !!clinicId,
    refetchInterval: 30_000,
    queryFn: () => api.listAppointments(clinicId, date, { doctorId: doctor ?? undefined }),
  });
  const preset = useQuery({
    queryKey: ['patient-chart', patientParam],
    enabled: !!patientParam,
    queryFn: () => api.getPatientChart(patientParam!),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
  };
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      refresh();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const begin = (a: Appointment) =>
    act(async () => {
      const r = await api.beginAppointment(a.id);
      router.push(`/opd/${r.encounter_id}`);
    });

  const rows = list.data ?? [];
  const active = rows.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show');

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('appt.title') }} />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Row>
        {can('patients.write') ? (
          <Button label={t('appt.new')} onPress={() => setEditing('new')} />
        ) : null}
      </Row>
      <DayNav
        date={date}
        today={today}
        onChange={setDate}
        label={fmtDate(date)}
        todayLabel={t('hms.todayButton')}
      />
      <ChipGroup
        options={[
          { value: '', label: t('appt.anyDoctor') },
          ...(doctors.data ?? [])
            .filter((d) => d.is_active)
            .map((d) => ({ value: d.id, label: d.display_name })),
        ]}
        selected={[doctor ?? '']}
        onToggle={(v) => setDoctor(v || null)}
      />
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {list.data ? (
        <AppText color="textMuted">
          {rows.length ? t('appt.count', { count: active.length }) : t('appt.empty')}
        </AppText>
      ) : null}
      {rows.map((a) => (
        <Card key={a.id}>
          <Row>
            <View style={{ width: 84 }}>
              <AppText variant="heading">{fmtTime(a.starts_at)}</AppText>
              <AppText variant="caption" color="textMuted">
                {`${a.duration_minutes} min`}
              </AppText>
            </View>
            <View style={{ flex: 1, minWidth: 180 }}>
              <AppText variant="label">{a.patient.full_name}</AppText>
              <AppText variant="caption" color="textMuted">
                {[a.patient.uhid, ageSex(a.patient), a.doctor_name, a.reason]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            <StatusBadge label={t(`appt.status.${a.status}` as MessageKey)} tone={tone(a.status)} />
          </Row>
          <Row>
            {can('patients.write') && a.status === 'booked' ? (
              <Button
                variant="secondary"
                label={t('appt.markArrived')}
                onPress={() => act(() => api.setAppointmentStatus(a.id, 'arrived'))}
              />
            ) : null}
            {can('vitals.write') && (a.status === 'booked' || a.status === 'arrived') ? (
              <Button label={t('appt.start')} onPress={() => begin(a)} />
            ) : null}
            {a.encounter_id && can('clinical.read') ? (
              <LinkButton
                label={t('appt.openConsult')}
                onPress={() => router.push(`/opd/${a.encounter_id}`)}
              />
            ) : null}
            {can('patients.write') && (a.status === 'booked' || a.status === 'arrived') ? (
              <>
                <LinkButton label={t('appt.edit')} onPress={() => setEditing(a)} />
                <LinkButton
                  label={t('appt.markNoShow')}
                  onPress={() => act(() => api.setAppointmentStatus(a.id, 'no_show'))}
                />
                <LinkButton
                  label={t('appt.cancel')}
                  onPress={() => {
                    setReason('');
                    setCancelling(a);
                  }}
                />
              </>
            ) : null}
            {can('patients.write') && a.status === 'no_show' ? (
              <LinkButton
                label={t('appt.undo')}
                onPress={() => act(() => api.setAppointmentStatus(a.id, 'booked'))}
              />
            ) : null}
            <LinkButton
              label={t('hms.open')}
              onPress={() => router.push(`/patients/${a.patient_id}`)}
            />
          </Row>
          {a.cancel_reason ? (
            <AppText variant="caption" color="textMuted">
              {a.cancel_reason}
            </AppText>
          ) : null}
        </Card>
      ))}

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={t(editing === 'new' ? 'appt.newTitle' : 'appt.edit')}
      >
        {editing ? (
          <AppointmentForm
            key={editing === 'new' ? `new:${preset.data?.patient.id ?? ''}` : editing.id}
            appointment={editing === 'new' ? undefined : editing}
            presetPatient={editing === 'new' ? (preset.data?.patient ?? null) : null}
            defaultDate={date < today ? today : date}
            onSaved={(a) => {
              setEditing(null);
              setNotice(t('appt.booked', { no: a.appointment_no }));
              setDate(istParts(a.starts_at).date);
              refresh();
            }}
          />
        ) : null}
      </Sheet>
      <Sheet visible={!!cancelling} onClose={() => setCancelling(null)} title={t('appt.cancel')}>
        <TextField
          label={t('appt.cancelReason')}
          value={reason}
          onChangeText={setReason}
          maxLength={300}
        />
        <Button
          label={t('appt.cancel')}
          onPress={() => {
            const a = cancelling!;
            setCancelling(null);
            void act(() => api.setAppointmentStatus(a.id, 'cancelled', reason));
          }}
        />
      </Sheet>
    </Screen>
  );
}

function AppointmentForm({
  appointment,
  presetPatient,
  defaultDate,
  onSaved,
}: {
  appointment?: Appointment;
  presetPatient: PatientBrief | null;
  defaultDate: string;
  onSaved: (a: Appointment) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId } = useHms();
  const doctors = useClinicDoctors(clinicId);
  const [patient, setPatient] = useState<PatientBrief | null>(
    () => appointment?.patient ?? presetPatient,
  );
  const [f, setF] = useState(() => ({
    doctor_id: appointment?.doctor_id ?? '',
    date: appointment ? istParts(appointment.starts_at).date : defaultDate,
    time: appointment ? istParts(appointment.starts_at).time : '10:00',
    duration: String(appointment?.duration_minutes ?? 15),
    reason: appointment?.reason ?? '',
    notes: appointment?.notes ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const startsAt = istTimestamp(f.date, f.time);
    const minutes = Math.round(Number(f.duration));
    if (!patient || !startsAt || !(minutes >= 5 && minutes <= 240))
      return setError(t('error.invalid_input'));
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.saveAppointment(clinicId, {
          id: appointment?.id,
          patient_id: patient.id,
          doctor_id: f.doctor_id || null,
          starts_at: startsAt,
          duration_minutes: minutes,
          reason: f.reason.trim() || undefined,
          notes: f.notes.trim() || undefined,
        }),
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {patient ? (
        <PatientBanner
          patient={patient}
          right={
            appointment ? null : (
              <LinkButton label={t('hms.edit')} onPress={() => setPatient(null)} />
            )
          }
        />
      ) : (
        <PatientSearch onPick={setPatient} />
      )}
      <ChipGroup
        label={t('appt.doctor')}
        options={[
          { value: '', label: t('appt.anyDoctor') },
          ...(doctors.data ?? [])
            .filter((d) => d.is_active)
            .map((d) => ({ value: d.id, label: d.display_name })),
        ]}
        selected={[f.doctor_id]}
        onToggle={(doctor_id) => setF((x) => ({ ...x, doctor_id }))}
      />
      <Row>
        <View style={{ width: 160 }}>
          <TextField
            label={t('appt.date')}
            value={f.date}
            onChangeText={(date) => setF((x) => ({ ...x, date }))}
            maxLength={10}
          />
        </View>
        <View style={{ width: 130 }}>
          <TextField
            label={t('appt.time')}
            value={f.time}
            onChangeText={(time) => setF((x) => ({ ...x, time }))}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
        </View>
        <View style={{ width: 90 }}>
          <TextField
            label={t('appt.duration')}
            value={f.duration}
            onChangeText={(duration) => setF((x) => ({ ...x, duration }))}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
      </Row>
      <TextField
        label={t('appt.reason')}
        value={f.reason}
        onChangeText={(reason) => setF((x) => ({ ...x, reason }))}
        maxLength={300}
      />
      <TextField
        label={t('appt.notes')}
        value={f.notes}
        onChangeText={(notes) => setF((x) => ({ ...x, notes }))}
        maxLength={1000}
      />
      <Button label={t('hms.save')} onPress={save} loading={busy} />
    </>
  );
}
