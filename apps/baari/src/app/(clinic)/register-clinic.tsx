import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { normalizeIndianMobile } from '@baari/core';
import { AppText, Banner, Button, ChipGroup, Screen, TextField } from '@baari/ui';
import type { OrgType } from '@baari/api';
import { DoctorForm } from '@/components/doctor-form';
import { SessionForm } from '@/components/session-form';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { LOGIN_METHOD } from '@/lib/features';
import { useT } from '@/lib/i18n';

type Step = 'clinic' | 'doctor' | 'timings';

/** Owner onboarding (docs/PLAN.md §5.1): clinic → first doctor → OPD timings. */
export default function RegisterClinic() {
  const t = useT();
  const errorText = useErrorText();
  const { refreshMe, setActiveClinicId, setMode } = useAuth();
  const [step, setStep] = useState<Step>('clinic');
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [savedTimings, setSavedTimings] = useState(0);

  const [name, setName] = useState('');
  const [type, setType] = useState<OrgType>('clinic');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submitClinic = async () => {
    if (name.trim().length < 2 || !city.trim()) return setError(t('clinic.field.required'));
    if (pincode && !/^[1-9]\d{5}$/.test(pincode)) return setError(t('clinic.field.invalidPincode'));
    const phoneE164 = phone ? normalizeIndianMobile(phone) : null;
    if (phone && !phoneE164) return setError(t('auth.phone.invalid'));
    setBusy(true);
    setError(null);
    try {
      const r = await api.createOrganization(name.trim(), type, {
        name: name.trim(),
        address_line: address.trim() || null,
        city: city.trim(),
        state: state.trim() || null,
        pincode: pincode || null,
        phone: phoneE164,
      });
      await refreshMe();
      setActiveClinicId(r.clinic_id);
      setClinicId(r.clinic_id);
      setStep('doctor');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const finish = () => {
    setMode('clinic');
    router.replace('/hospital');
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('clinic.register.title') }} />
      {step === 'clinic' ? (
        <>
          <AppText variant="title">{t('clinic.register.title')}</AppText>
          <AppText color="textMuted">{t('clinic.register.subtitle')}</AppText>
          <TextField
            label={t('clinic.field.name')}
            value={name}
            onChangeText={setName}
            maxLength={120}
          />
          <ChipGroup
            label={t('clinic.field.type')}
            options={(['clinic', 'hospital', 'lab'] as const).map((v) => ({
              value: v,
              label: t(`clinic.type.${v}`),
            }))}
            selected={[type]}
            onToggle={setType}
          />
          <TextField
            label={t('clinic.field.address')}
            value={address}
            onChangeText={setAddress}
            maxLength={300}
          />
          <TextField
            label={t('clinic.field.city')}
            value={city}
            onChangeText={setCity}
            maxLength={80}
          />
          <TextField
            label={t('clinic.field.state')}
            value={state}
            onChangeText={setState}
            maxLength={80}
          />
          <TextField
            label={t('clinic.field.pincode')}
            value={pincode}
            onChangeText={setPincode}
            keyboardType="number-pad"
            maxLength={6}
          />
          <TextField
            label={`${t('clinic.field.phone')} (${t('common.optional')})`}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            maxLength={16}
          />
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button label={t('clinic.register.submit')} onPress={submitClinic} loading={busy} />
          <AppText variant="caption" color="textMuted">
            {LOGIN_METHOD === 'email' ? t('clinic.register.joinEmail') : t('clinic.register.join')}
          </AppText>
        </>
      ) : null}

      {step === 'doctor' && clinicId ? (
        <>
          <AppText variant="title">{t('clinic.register.doctorStep')}</AppText>
          <DoctorForm
            clinicId={clinicId}
            onSaved={(id) => {
              setDoctorId(id);
              setStep('timings');
            }}
          />
        </>
      ) : null}

      {step === 'timings' && doctorId ? (
        <>
          <AppText variant="title">{t('clinic.register.timingStep')}</AppText>
          {savedTimings > 0 ? <Banner tone="success">{t('common.saved')}</Banner> : null}
          <SessionForm
            key={savedTimings}
            doctorId={doctorId}
            onSaved={() => setSavedTimings((n) => n + 1)}
          />
          <Button
            label={t('clinic.register.finish')}
            variant="secondary"
            onPress={finish}
            disabled={savedTimings === 0}
          />
        </>
      ) : null}
    </Screen>
  );
}
