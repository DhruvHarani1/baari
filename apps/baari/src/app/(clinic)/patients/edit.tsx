import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientForm } from '@/components/hms/patient-form';
import { api } from '@/lib/backend';
import { useT } from '@/lib/i18n';

/** Register a patient (no id) or edit one (?id=). */
export default function EditPatient() {
  const t = useT();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const chart = useQuery({
    queryKey: ['patient-chart', id],
    enabled: !!id,
    queryFn: () => api.getPatientChart(id!),
  });
  if (id && !chart.data) return <Loading />;
  return (
    <Screen>
      <Stack.Screen options={{ title: t(id ? 'patients.editTitle' : 'patients.new') }} />
      <PatientForm
        patient={chart.data?.patient}
        onSaved={(p) => {
          void queryClient.invalidateQueries({ queryKey: ['patient-chart', p.id] });
          void queryClient.invalidateQueries({ queryKey: ['patients-search'] });
          if (id) router.back();
          else router.replace(`/patients/${p.id}`);
        }}
      />
    </Screen>
  );
}
