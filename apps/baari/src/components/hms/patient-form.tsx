import { useState } from 'react';
import { View } from 'react-native';
import { BLOOD_GROUPS, SEXES, type Patient, type PatientInput } from '@baari/api';
import { normalizeIndianMobile } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ChipGroup, TextField, ToggleRow, spacing } from '@baari/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const toE164 = (v: string) => {
  const s = v.trim();
  if (!s) return null;
  if (s.startsWith('+')) return s.replace(/\s/g, '');
  return normalizeIndianMobile(s);
};

/** Register a new patient or edit one. Calls onSaved with the stored record. */
export function PatientForm({
  patient,
  initialName,
  onSaved,
}: {
  patient?: Patient | null;
  initialName?: string;
  onSaved: (p: Patient) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { orgId, clinicId } = useHms();
  const [name, setName] = useState(patient?.full_name ?? initialName ?? '');
  const [sex, setSex] = useState<string | null>(patient?.sex ?? null);
  const [age, setAge] = useState(
    patient?.dob_is_estimate && patient.age_years != null ? String(patient.age_years) : '',
  );
  const [dob, setDob] = useState(
    patient && !patient.dob_is_estimate ? (patient.date_of_birth ?? '') : '',
  );
  const [phone, setPhone] = useState(patient?.phone ?? '');
  const [allergies, setAllergies] = useState(patient?.allergies ?? '');
  const [more, setMore] = useState(!!patient);
  const [f, setF] = useState({
    guardian_name: patient?.guardian_name ?? '',
    address: patient?.address ?? '',
    city: patient?.city ?? '',
    email: patient?.email ?? '',
    blood_group: patient?.blood_group ?? '',
    chronic_conditions: patient?.chronic_conditions ?? '',
    emergency_contact_name: patient?.emergency_contact_name ?? '',
    emergency_contact_phone: patient?.emergency_contact_phone ?? '',
    notes: patient?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setError(null);
    const e164 = toE164(phone);
    if (!name.trim() || (phone.trim() && !e164)) {
      setError(t(!name.trim() ? 'error.invalid_input' : 'auth.phone.invalid'));
      return;
    }
    const emergency = toE164(f.emergency_contact_phone);
    const data: PatientInput = {
      id: patient?.id,
      full_name: name,
      sex: (sex as Patient['sex']) ?? null,
      phone: e164,
      allergies,
      registered_clinic_id: patient?.registered_clinic_id ?? clinicId,
      ...f,
      emergency_contact_phone: emergency,
      blood_group: f.blood_group || null,
    };
    if (dob.trim()) data.date_of_birth = dob.trim();
    else if (age.trim()) data.age_years = Number(age);
    else data.date_of_birth = null;
    setBusy(true);
    try {
      onSaved(await api.savePatient(orgId, data));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.md }}>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <TextField
        label={t('patients.name')}
        value={name}
        onChangeText={setName}
        autoFocus={!patient}
        maxLength={100}
      />
      <ChipGroup
        label={t('patients.sex')}
        options={SEXES.map((s) => ({ value: s, label: t(`patients.sex.${s}` as MessageKey) }))}
        selected={sex ? [sex] : []}
        onToggle={(v) => setSex(v === sex ? null : v)}
      />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('patients.age')}
            value={age}
            onChangeText={setAge}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
        <View style={{ flex: 2 }}>
          <TextField
            label={t('patients.dob')}
            value={dob}
            onChangeText={setDob}
            placeholder="1985-04-12"
            maxLength={10}
          />
        </View>
      </View>
      <TextField
        label={t('patients.phone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={16}
      />
      <TextField
        label={t('patients.allergies')}
        hint={t('patients.allergiesHint')}
        value={allergies}
        onChangeText={setAllergies}
        maxLength={500}
      />
      <ToggleRow label={t('patients.more')} value={more} onChange={setMore} />
      {more ? (
        <>
          <TextField
            label={t('patients.guardian')}
            value={f.guardian_name}
            onChangeText={set('guardian_name')}
            maxLength={100}
          />
          <TextField
            label={t('patients.address')}
            value={f.address}
            onChangeText={set('address')}
            maxLength={300}
          />
          <TextField
            label={t('patients.city')}
            value={f.city}
            onChangeText={set('city')}
            maxLength={80}
          />
          <ChipGroup
            label={t('patients.bloodGroup')}
            options={BLOOD_GROUPS.map((b) => ({ value: b, label: b }))}
            selected={f.blood_group ? [f.blood_group as (typeof BLOOD_GROUPS)[number]] : []}
            onToggle={(v) => set('blood_group')(v === f.blood_group ? '' : v)}
          />
          <TextField
            label={t('patients.chronic')}
            hint={t('patients.chronicHint')}
            value={f.chronic_conditions}
            onChangeText={set('chronic_conditions')}
            maxLength={500}
          />
          <TextField
            label={t('patients.emergencyName')}
            value={f.emergency_contact_name}
            onChangeText={set('emergency_contact_name')}
            maxLength={100}
          />
          <TextField
            label={t('patients.emergencyPhone')}
            value={f.emergency_contact_phone}
            onChangeText={set('emergency_contact_phone')}
            keyboardType="phone-pad"
            maxLength={16}
          />
          <TextField
            label={t('patients.email')}
            value={f.email}
            onChangeText={set('email')}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={254}
          />
          <TextField
            label={t('patients.notes')}
            value={f.notes}
            onChangeText={set('notes')}
            maxLength={500}
          />
        </>
      ) : (
        <AppText variant="caption" color="textMuted">
          {t('patients.dobOrAge')}
        </AppText>
      )}
      <Button label={t('hms.save')} onPress={save} loading={busy} />
    </View>
  );
}
