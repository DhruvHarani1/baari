import { router, Stack } from 'expo-router';
import { Button, maxDeskWidth, Screen } from '@baari/ui';
import { PatientSearch } from '@/components/hms/patient-picker';
import { useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Patient register: search by name, phone or UHID; register new patients. */
export default function Patients() {
  const t = useT();
  const { can } = useHms();
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('patients.title') }} />
      {can('patients.write') ? (
        <Button label={t('patients.register')} onPress={() => router.push('/patients/edit')} />
      ) : null}
      <PatientSearch allowRegister={false} onPick={(p) => router.push(`/patients/${p.id}`)} />
    </Screen>
  );
}
