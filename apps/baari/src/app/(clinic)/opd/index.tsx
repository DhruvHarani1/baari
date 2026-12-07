import { useState } from 'react';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import { AppText, Badge, Banner, Button, ListRow, maxDeskWidth, Screen } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientPickerSheet } from '@/components/hms/patient-picker';
import { Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, fmtDateTime, useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Consultations of a day (doctor's worklist). */
export default function OpdList() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { clinicId, today, can } = useHms();
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['encounters', clinicId, date],
    enabled: !!clinicId && !!date,
    queryFn: () => api.listEncounters(clinicId, date),
  });

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('opd.title') }} />
      {can('vitals.write') ? (
        <Button label={t('opd.new')} onPress={() => setPicking(true)} />
      ) : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Row>
        <Button
          variant="ghost"
          label={t('hms.previousDay')}
          onPress={() => setDate(addDays(date, -1))}
        />
        <AppText variant="heading">{t('opd.worklist', { date: fmtDate(date) })}</AppText>
        {date < today ? (
          <>
            <Button
              variant="ghost"
              label={t('hms.nextDay')}
              onPress={() => setDate(addDays(date, 1))}
            />
            <Button variant="ghost" label={t('hms.todayButton')} onPress={() => setDate(today)} />
          </>
        ) : null}
      </Row>
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="warning">{errorText(list.error)}</Banner> : null}
      {list.data?.length === 0 ? <AppText color="textMuted">{t('opd.empty')}</AppText> : null}
      {(list.data ?? []).map((e) => (
        <ListRow
          key={e.id}
          title={`${e.token_no ? `#${e.token_no} · ` : ''}${e.patient.full_name}`}
          subtitle={[
            e.patient.uhid,
            ageSex(e.patient),
            fmtDateTime(e.started_at),
            e.doctor_name,
            e.diagnosis,
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            <Badge
              label={t(`opd.status.${e.status}` as MessageKey)}
              tone={
                e.status === 'completed' ? 'success' : e.status === 'open' ? 'warning' : 'neutral'
              }
            />
          }
          onPress={() => router.push(`/opd/${e.id}`)}
        />
      ))}
      <PatientPickerSheet
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={async (p) => {
          setPicking(false);
          try {
            const e = await api.startEncounter(clinicId, p.id);
            router.push(`/opd/${e.id}`);
          } catch (err) {
            setError(errorText(err));
          }
        }}
      />
    </Screen>
  );
}
