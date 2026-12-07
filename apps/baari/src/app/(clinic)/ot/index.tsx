import { useState } from 'react';
import { SurgeryForm, surgeryTone } from '@/components/hms/surgery-form';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import type { Surgery } from '@baari/api';
import {
  AppText,
  Banner,
  Button,
  ListRow,
  maxDeskWidth,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { DayNav, Row, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtTime, istParts, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** OT schedule for a day, by theatre; schedule surgeries; owners add theatres. */
export default function OperationTheatre() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { clinicId, today, can } = useHms();
  const [date, setDate] = useState(today);
  const [sheet, setSheet] = useState<'surgery' | 'theatre' | null>(null);
  const [theatreName, setTheatreName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const data = useQuery({
    queryKey: ['surgeries', clinicId, date],
    enabled: !!clinicId,
    refetchInterval: 30_000,
    queryFn: () => api.listSurgeries(clinicId, date),
  });
  const theatres = (data.data?.theatres ?? []).filter((x) => x.is_active);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['surgeries'] });

  const addTheatre = async () => {
    setError(null);
    try {
      await api.saveTheatre(clinicId, { name: theatreName.trim() });
      setTheatreName('');
      setSheet(null);
      refresh();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('ot.title') }} />
      {error && !sheet ? <Banner tone="danger">{error}</Banner> : null}
      <Row>
        {theatres.length ? (
          <Button label={t('ot.schedule')} onPress={() => setSheet('surgery')} />
        ) : null}
        {can('setup') ? (
          <Button
            variant="secondary"
            label={t('ot.addTheatre')}
            onPress={() => setSheet('theatre')}
          />
        ) : null}
      </Row>
      <DayNav
        date={date}
        today={today}
        onChange={setDate}
        label={fmtDate(date)}
        todayLabel={t('hms.todayButton')}
      />
      {data.isLoading ? <Loading /> : null}
      {data.error ? <Banner tone="danger">{errorText(data.error)}</Banner> : null}
      {data.data && theatres.length === 0 ? (
        <Banner tone="info">{t('ot.noTheatres')}</Banner>
      ) : null}
      {theatres.map((th) => {
        const list = (data.data?.surgeries ?? []).filter((s) => s.theatre_id === th.id);
        return (
          <View key={th.id} style={{ gap: 8 }}>
            <SectionTitle>{th.name}</SectionTitle>
            {list.length === 0 ? <AppText color="textMuted">{t('ot.empty')}</AppText> : null}
            {list.map((s) => (
              <SurgeryRow key={s.id} surgery={s} />
            ))}
          </View>
        );
      })}
      <Sheet
        visible={sheet === 'surgery'}
        onClose={() => setSheet(null)}
        title={t('ot.scheduleTitle')}
      >
        {sheet === 'surgery' ? (
          <SurgeryForm
            theatres={theatres}
            defaultDate={date < today ? today : date}
            onSaved={(s) => {
              setSheet(null);
              setDate(istParts(s.scheduled_at).date);
              refresh();
            }}
          />
        ) : null}
      </Sheet>
      <Sheet
        visible={sheet === 'theatre'}
        onClose={() => setSheet(null)}
        title={t('ot.addTheatre')}
      >
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <TextField
          label={t('ot.theatreName')}
          value={theatreName}
          onChangeText={setTheatreName}
          maxLength={60}
        />
        <Button label={t('hms.save')} disabled={!theatreName.trim()} onPress={addTheatre} />
      </Sheet>
    </Screen>
  );
}

function SurgeryRow({ surgery: s }: { surgery: Surgery }) {
  const t = useT();
  return (
    <ListRow
      title={`${fmtTime(s.scheduled_at)}–${fmtTime(s.ends_at)} · ${s.procedure}`}
      subtitle={[s.patient.full_name, s.patient.uhid, s.surgeon_name, s.surgery_no]
        .filter(Boolean)
        .join(' · ')}
      right={
        <StatusBadge
          label={t(`ot.status.${s.status}` as MessageKey)}
          tone={surgeryTone(s.status)}
        />
      }
      onPress={() => router.push(`/ot/${s.id}`)}
    />
  );
}
