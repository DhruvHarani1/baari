import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { PatientBrief } from '@baari/api';
import { Button, Card, maxDeskWidth, Screen } from '@baari/ui';
import { LabOrderSheet } from '@/components/hms/lab-order-sheet';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { LinkButton } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useT } from '@/lib/i18n';

/** Order lab tests for a patient from the desk (?patient= to preselect). */
export default function NewLabOrder() {
  const t = useT();
  const { patient: patientParam } = useLocalSearchParams<{ patient?: string }>();
  const preset = useQuery({
    queryKey: ['patient-chart', patientParam],
    enabled: !!patientParam,
    queryFn: () => api.getPatientChart(patientParam!),
  });
  const [picked, setPicked] = useState<PatientBrief | null>(null);
  const [cleared, setCleared] = useState(false);
  const [open, setOpen] = useState(true);
  const patient = picked ?? (cleared ? null : (preset.data?.patient ?? null));
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('lab.newOrderTitle') }} />
      {patient ? (
        <>
          <PatientBanner
            patient={patient}
            right={
              <LinkButton
                label={t('hms.edit')}
                onPress={() => {
                  setPicked(null);
                  setCleared(true);
                }}
              />
            }
          />
          <Button label={t('lab.chooseTests')} onPress={() => setOpen(true)} />
          <LabOrderSheet visible={open} onClose={() => setOpen(false)} patientId={patient.id} />
        </>
      ) : (
        <Card>
          <PatientSearch
            onPick={(p) => {
              setPicked(p);
              setOpen(true);
            }}
          />
        </Card>
      )}
      <Button variant="ghost" label={t('lab.title')} onPress={() => router.replace('/lab')} />
    </Screen>
  );
}
