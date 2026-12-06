import { Stack, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { formatTime12 } from '@baari/core';
import { AppText, Button, Card, ListRow, Screen, SectionTitle } from '@baari/ui';
import { SessionForm } from '@/components/session-form';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import type { MessageKey } from '@baari/i18n';
import { useT } from '@/lib/i18n';

/** A doctor's weekly OPD timings: list, delete, add. */
export default function DoctorTimings() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeClinic } = useAuth();
  const queryClient = useQueryClient();
  const doctors = useClinicDoctors(activeClinic?.id);
  const doctor = doctors.data?.find((d) => d.id === id);
  const isOwner = activeClinic?.role === 'owner';
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });

  if (!doctor) return null;
  const sessions = [...doctor.doctor_sessions].sort(
    (a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time),
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: doctor.display_name }} />
      <AppText variant="title">{doctor.display_name}</AppText>
      {doctor.speciality ? <AppText color="textMuted">{doctor.speciality}</AppText> : null}

      <SectionTitle>{t('doctor.timings')}</SectionTitle>
      <Card>
        {sessions.length === 0 ? <AppText color="textMuted">{t('session.none')}</AppText> : null}
        {sessions.map((s) => (
          <ListRow
            key={s.id}
            title={`${t(`weekday.${s.weekday}` as MessageKey)} · ${s.name}`}
            subtitle={`${t('session.range', { start: formatTime12(s.start_time), end: formatTime12(s.end_time) })} · ${s.max_tokens}`}
            right={
              isOwner ? (
                <Button
                  label={t('common.delete')}
                  variant="ghost"
                  onPress={async () => {
                    await supabase.from('doctor_sessions').delete().eq('id', s.id);
                    void refresh();
                  }}
                />
              ) : null
            }
          />
        ))}
      </Card>

      {isOwner ? (
        <>
          <SectionTitle>{t('session.add')}</SectionTitle>
          <Card>
            <SessionForm doctorId={doctor.id} onSaved={() => void refresh()} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
