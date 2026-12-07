import { View } from 'react-native';
import type { Patient, PatientBrief } from '@baari/api';
import { AppText, Banner, Card, spacing } from '@baari/ui';
import { useAgeSex } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Who this screen is about: name, UHID, age/sex, phone, and allergies in red. */
export function PatientBanner({
  patient,
  right,
}: {
  patient: (PatientBrief & Partial<Patient>) | null | undefined;
  right?: React.ReactNode;
}) {
  const t = useT();
  const ageSex = useAgeSex();
  if (!patient) return null;
  const line = [patient.uhid, ageSex(patient), patient.phone, patient.blood_group]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card>
      <View
        style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', flexWrap: 'wrap' }}
      >
        <View style={{ flex: 1, minWidth: 200 }}>
          <AppText variant="title">{patient.full_name}</AppText>
          <AppText color="textMuted">{line}</AppText>
          {patient.chronic_conditions ? (
            <AppText variant="caption" color="warning">
              {patient.chronic_conditions}
            </AppText>
          ) : null}
        </View>
        {right}
      </View>
      {patient.allergies ? (
        <Banner tone="danger">
          {t('patients.allergyBadge', { allergies: patient.allergies })}
        </Banner>
      ) : null}
    </Card>
  );
}
