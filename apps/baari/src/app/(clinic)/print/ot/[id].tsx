import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PrintInfo, PrintPage } from '@/components/hms/print-page';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Printable operation note. */
export default function PrintOtNote() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { clinic } = useHms();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['surgery', id], queryFn: () => api.getSurgery(id) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Banner tone="danger">{errorText(q.error)}</Banner>;
  const s = q.data;
  return (
    <ScrollView>
      <PrintPage
        title={t('ot.noteTitle')}
        clinic={{ name: clinic?.name ?? '', address_line: null, city: null, phone: null }}
      >
        <PrintInfo
          items={[
            [t('patients.name'), s.patient.full_name],
            [t('patients.uhid'), s.patient.uhid],
            [`${t('patients.age')} / ${t('patients.sex')}`, ageSex(s.patient)],
            ['OT No.', s.surgery_no],
            [t('ot.theatre'), s.theatre],
            [t('ipd.title'), s.admission_no],
            [t('ot.start'), fmtDateTime(s.started_at ?? s.scheduled_at)],
            [t('ot.complete'), fmtDateTime(s.ended_at)],
            [t('ot.surgeon'), s.surgeon_name],
            [
              t('ot.anaesthesia').replace(/ \(.*\)/, ''),
              [s.anaesthesia, s.anaesthetist].filter(Boolean).join(' · '),
            ],
            [t('ot.assistants'), s.assistants],
          ]}
        />
        <AppText variant="heading">{t('ot.procedure')}</AppText>
        <AppText>{s.procedure}</AppText>
        {s.pre_op_notes ? (
          <>
            <AppText variant="heading">{t('ot.preOp')}</AppText>
            <AppText>{s.pre_op_notes}</AppText>
          </>
        ) : null}
        <AppText variant="heading">{t('ot.operative')}</AppText>
        <AppText>{s.operative_notes ?? ''}</AppText>
        <View style={{ marginTop: spacing.xxl, alignItems: 'flex-end' }}>
          <AppText color="textMuted">{t('hms.signature')}</AppText>
          {s.surgeon_name ? <AppText>{s.surgeon_name}</AppText> : null}
        </View>
      </PrintPage>
    </ScrollView>
  );
}
