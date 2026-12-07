import { useState } from 'react';
import { View } from 'react-native';
import {
  ER_ARRIVALS,
  ER_TRIAGES,
  SEXES,
  type ErArrival,
  type ErCase,
  type ErTriage,
  type Patient,
  type Sex,
} from '@baari/api';
import { normalizeIndianMobile } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ChipGroup, TextField, ToggleRow } from '@baari/ui';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const TRIAGE_COLORS: Record<ErTriage, string> = {
  red: '#DC2626',
  yellow: '#CA8A04',
  green: '#16A34A',
};

/** A solid triage colour block, readable without relying on colour alone. */
export function TriageBadge({ triage }: { triage: ErTriage | null }) {
  const t = useT();
  return (
    <View
      style={{
        minWidth: 72,
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 8,
        alignItems: 'center',
        backgroundColor: triage ? TRIAGE_COLORS[triage] : '#94A3B8',
      }}
    >
      <AppText variant="caption" style={{ color: '#FFFFFF', fontWeight: '700' }}>
        {triage ? t(`er.triageShort.${triage}` as MessageKey) : '—'}
      </AppText>
    </View>
  );
}

/** One-step casualty registration. The name may be left empty for an unknown patient. */
export function ErRegisterForm({ onSaved }: { onSaved: (c: ErCase) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId } = useHms();
  const doctors = useClinicDoctors(clinicId);
  const [existing, setExisting] = useState<Patient | null>(null);
  const [searching, setSearching] = useState(false);
  const [f, setF] = useState({
    triage: '' as ErTriage | '',
    full_name: '',
    sex: '' as Sex | '',
    age: '',
    phone: '',
    arrival: 'walk_in' as ErArrival,
    complaint: '',
    mlc: false,
    doctor: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set =
    <K extends keyof typeof f>(k: K) =>
    (v: (typeof f)[K]) =>
      setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    const age = f.age.trim() ? Math.round(Number(f.age)) : undefined;
    const phone = f.phone.trim() ? normalizeIndianMobile(f.phone) : undefined;
    if (!f.triage || (age != null && !(age >= 0 && age <= 120)) || phone === null)
      return setError(t('error.invalid_input'));
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.registerEmergency(clinicId, {
          patient_id: existing?.id,
          full_name: existing ? undefined : f.full_name.trim() || undefined,
          sex: existing ? undefined : f.sex || undefined,
          age_years: existing ? undefined : age,
          phone: existing ? undefined : phone,
          triage: f.triage,
          arrival_mode: f.arrival,
          is_mlc: f.mlc,
          chief_complaint: f.complaint.trim() || undefined,
          doctor_id: f.doctor || undefined,
        }),
      );
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <ChipGroup
        label={t('er.triage')}
        options={ER_TRIAGES.map((tr) => ({ value: tr, label: t(`er.triage.${tr}` as MessageKey) }))}
        selected={f.triage ? [f.triage] : []}
        onToggle={set('triage')}
      />
      {existing ? (
        <PatientBanner
          patient={existing}
          right={<LinkButton label={t('hms.edit')} onPress={() => setExisting(null)} />}
        />
      ) : searching ? (
        <>
          <PatientSearch onPick={setExisting} allowRegister={false} autoFocus />
          <LinkButton label={t('er.newPatient')} onPress={() => setSearching(false)} />
        </>
      ) : (
        <>
          <TextField
            label={t('patients.name')}
            hint={t('er.nameHint')}
            value={f.full_name}
            onChangeText={set('full_name')}
            maxLength={100}
          />
          <ChipGroup
            label={t('patients.sex')}
            options={SEXES.map((s) => ({ value: s, label: t(`patients.sex.${s}` as MessageKey) }))}
            selected={f.sex ? [f.sex] : []}
            onToggle={set('sex')}
          />
          <Row>
            <View style={{ width: 140 }}>
              <TextField
                label={t('patients.age')}
                value={f.age}
                onChangeText={set('age')}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
            <View style={{ flex: 1, minWidth: 180 }}>
              <TextField
                label={t('patients.phone')}
                value={f.phone}
                onChangeText={set('phone')}
                keyboardType="phone-pad"
                maxLength={16}
              />
            </View>
          </Row>
          <LinkButton label={t('er.findExisting')} onPress={() => setSearching(true)} />
        </>
      )}
      <ChipGroup
        label={t('er.arrival')}
        options={ER_ARRIVALS.map((a) => ({ value: a, label: t(`er.arrival.${a}` as MessageKey) }))}
        selected={[f.arrival]}
        onToggle={set('arrival')}
      />
      <TextField
        label={t('er.complaint')}
        value={f.complaint}
        onChangeText={set('complaint')}
        maxLength={1000}
      />
      <ToggleRow label={t('er.mlc')} value={f.mlc} onChange={set('mlc')} />
      <ChipGroup
        label={t('er.doctor')}
        options={[
          { value: '', label: t('er.noDoctor') },
          ...(doctors.data ?? [])
            .filter((d) => d.is_active)
            .map((d) => ({ value: d.id, label: d.display_name })),
        ]}
        selected={[f.doctor]}
        onToggle={set('doctor')}
      />
      <Button label={t('er.register')} loading={busy} onPress={save} />
    </>
  );
}
