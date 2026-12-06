import { useState } from 'react';
import { Banner, Button, TextField, ToggleRow } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

/** Add a doctor to a clinic. "I am the doctor" links the doctor to the signed-in owner. */
export function DoctorForm({
  clinicId,
  onSaved,
}: {
  clinicId: string;
  onSaved: (doctorId: string) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { me, session } = useAuth();
  const [isMe, setIsMe] = useState(false);
  const [name, setName] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [qualification, setQualification] = useState('');
  const [registration, setRegistration] = useState('');
  const [council, setCouncil] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (name.trim().length < 2) return setError(t('clinic.field.required'));
    setBusy(true);
    setError(null);
    try {
      const { data, error: e } = await supabase
        .from('doctors')
        .insert({
          clinic_id: clinicId,
          profile_id: isMe ? session?.user.id : null,
          display_name: name.trim(),
          speciality: speciality.trim() || null,
          qualification: qualification.trim() || null,
          registration_number: registration.trim() || null,
          registration_council: council.trim() || null,
        })
        .select('id')
        .single();
      if (e) throw e;
      onSaved(data.id);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ToggleRow
        label={t('doctor.iAmDoctor')}
        value={isMe}
        onChange={(v) => {
          setIsMe(v);
          if (v && !name) setName(me?.profile.full_name ?? '');
        }}
      />
      <TextField
        label={t('doctor.field.name')}
        value={name}
        onChangeText={setName}
        maxLength={100}
        placeholder="Dr. …"
      />
      <TextField
        label={t('doctor.field.speciality')}
        value={speciality}
        onChangeText={setSpeciality}
        maxLength={100}
      />
      <TextField
        label={t('doctor.field.qualification')}
        value={qualification}
        onChangeText={setQualification}
        maxLength={200}
      />
      <TextField
        label={t('doctor.field.registration')}
        value={registration}
        onChangeText={setRegistration}
        maxLength={50}
      />
      <TextField
        label={t('doctor.field.council')}
        value={council}
        onChangeText={setCouncil}
        maxLength={100}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('doctor.add')} onPress={save} loading={busy} />
    </>
  );
}
