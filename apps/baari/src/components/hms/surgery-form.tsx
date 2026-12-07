import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { PatientBrief, Surgery, SurgeryStatus, Theatre } from '@baari/api';
import { AppText, Banner, Button, ChipGroup, TextField } from '@baari/ui';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { istParts, istTimestamp, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

export const surgeryTone = (s: SurgeryStatus) =>
  s === 'completed'
    ? 'success'
    : s === 'cancelled'
      ? 'neutral'
      : s === 'in_progress'
        ? 'danger'
        : 'warning';

/** Schedule or edit a surgery. */
export function SurgeryForm({
  theatres,
  surgery,
  defaultDate,
  onSaved,
}: {
  theatres: Theatre[];
  surgery?: Surgery;
  defaultDate: string;
  onSaved: (s: Surgery) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId, can } = useHms();
  const doctors = useClinicDoctors(clinicId);
  const [patient, setPatient] = useState<PatientBrief | null>(() => surgery?.patient ?? null);
  const chart = useQuery({
    queryKey: ['patient-chart', patient?.id],
    enabled: !!patient && !surgery,
    queryFn: () => api.getPatientChart(patient!.id),
  });
  const openAdmission = chart.data?.admissions.find((a) => a.status === 'admitted');
  const [f, setF] = useState(() => ({
    theatre_id: surgery?.theatre_id ?? theatres[0]?.id ?? '',
    surgeon_id: surgery?.surgeon_id ?? '',
    procedure: surgery?.procedure ?? '',
    anaesthesia: surgery?.anaesthesia ?? '',
    anaesthetist: surgery?.anaesthetist ?? '',
    assistants: surgery?.assistants ?? '',
    date: surgery ? istParts(surgery.scheduled_at).date : defaultDate,
    time: surgery ? istParts(surgery.scheduled_at).time : '09:00',
    duration: String(surgery?.duration_minutes ?? 60),
    pre_op_notes: surgery?.pre_op_notes ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const save = async () => {
    const at = istTimestamp(f.date, f.time);
    const minutes = Math.round(Number(f.duration));
    if (!patient || !at || !f.procedure.trim() || !f.theatre_id || !(minutes >= 10)) {
      return setError(t('error.invalid_input'));
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.saveSurgery(clinicId, {
          id: surgery?.id,
          theatre_id: f.theatre_id,
          patient_id: patient.id,
          admission_id: surgery ? surgery.admission_id : (openAdmission?.id ?? null),
          surgeon_id: f.surgeon_id || null,
          procedure: f.procedure.trim(),
          anaesthesia: f.anaesthesia.trim() || undefined,
          anaesthetist: f.anaesthetist.trim() || undefined,
          assistants: f.assistants.trim() || undefined,
          scheduled_at: at,
          duration_minutes: minutes,
          pre_op_notes: f.pre_op_notes.trim() || undefined,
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
            surgery ? null : <LinkButton label={t('hms.edit')} onPress={() => setPatient(null)} />
          }
        />
      ) : (
        <PatientSearch onPick={setPatient} />
      )}
      {openAdmission ? (
        <AppText color="textMuted">
          {t('ot.linkedAdmission', { no: openAdmission.admission_no })}
        </AppText>
      ) : null}
      <ChipGroup
        label={t('ot.theatre')}
        options={theatres.map((x) => ({ value: x.id, label: x.name }))}
        selected={[f.theatre_id]}
        onToggle={(theatre_id) => set({ theatre_id })}
      />
      <TextField
        label={t('ot.procedure')}
        value={f.procedure}
        onChangeText={(procedure) => set({ procedure })}
        maxLength={200}
      />
      <ChipGroup
        label={t('ot.surgeon')}
        options={(doctors.data ?? [])
          .filter((d) => d.is_active)
          .map((d) => ({ value: d.id, label: d.display_name }))}
        selected={f.surgeon_id ? [f.surgeon_id] : []}
        onToggle={(surgeon_id) =>
          set({ surgeon_id: f.surgeon_id === surgeon_id ? '' : surgeon_id })
        }
      />
      <Row>
        <View style={{ width: 160 }}>
          <TextField
            label={t('appt.date')}
            value={f.date}
            onChangeText={(date) => set({ date })}
            maxLength={10}
          />
        </View>
        <View style={{ width: 130 }}>
          <TextField
            label={t('appt.time')}
            value={f.time}
            onChangeText={(time) => set({ time })}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
        </View>
        <View style={{ width: 150 }}>
          <TextField
            label={t('ot.duration')}
            value={f.duration}
            onChangeText={(duration) => set({ duration })}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
      </Row>
      <TextField
        label={t('ot.anaesthesia')}
        value={f.anaesthesia}
        onChangeText={(anaesthesia) => set({ anaesthesia })}
        maxLength={60}
      />
      <TextField
        label={t('ot.anaesthetist')}
        value={f.anaesthetist}
        onChangeText={(anaesthetist) => set({ anaesthetist })}
        maxLength={100}
      />
      <TextField
        label={t('ot.assistants')}
        value={f.assistants}
        onChangeText={(assistants) => set({ assistants })}
        maxLength={200}
      />
      {can('clinical.read') ? (
        <TextField
          label={t('ot.preOp')}
          value={f.pre_op_notes}
          onChangeText={(pre_op_notes) => set({ pre_op_notes })}
          multiline
          maxLength={2000}
        />
      ) : null}
      <Button label={t('hms.save')} onPress={save} loading={busy} />
    </>
  );
}
