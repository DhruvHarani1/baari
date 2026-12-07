import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PrintInfo, PrintPage } from '@/components/hms/print-page';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtDateTime, useAgeSex } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Printable discharge summary. */
export default function PrintDischarge() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { id } = useLocalSearchParams<{ id: string }>();
  const adm = useQuery({ queryKey: ['admission', id], queryFn: () => api.getAdmission(id) });
  if (adm.isLoading) return <Loading />;
  if (!adm.data) return <Banner tone="danger">{errorText(adm.error)}</Banner>;
  const a = adm.data;
  const s = a.discharge_summary ?? {};
  const section = (label: MessageKey, text?: string | null) =>
    text ? (
      <View style={{ gap: 2, marginTop: spacing.sm }}>
        <AppText variant="label">{t(label)}</AppText>
        <AppText>{text}</AppText>
      </View>
    ) : null;
  return (
    <ScrollView>
      <PrintPage title={t('ipd.summaryTitle')} clinic={a.clinic}>
        <PrintInfo
          items={[
            [t('patients.name'), a.patient.full_name],
            [t('patients.uhid'), a.patient.uhid],
            [`${t('patients.age')} / ${t('patients.sex')}`, ageSex(a.patient)],
            ['IP No.', a.admission_no],
            [t('ipd.admittedOn', { date: '' }).trim(), fmtDateTime(a.admitted_at)],
            [t('ipd.dischargedOn', { date: '' }).trim(), fmtDateTime(a.discharged_at)],
            [t('ipd.doctor'), a.doctor_name],
            [
              t('ipd.dischargeType'),
              a.discharge_type ? t(`ipd.dischargeType.${a.discharge_type}` as MessageKey) : null,
            ],
          ]}
        />
        {a.patient.allergies ? (
          <AppText variant="label">
            {t('patients.allergyBadge', { allergies: a.patient.allergies })}
          </AppText>
        ) : null}
        {section('ipd.reason', a.reason)}
        {section('ipd.provisionalDx', a.provisional_diagnosis)}
        {section('ipd.finalDx', a.final_diagnosis)}
        {section('ipd.course', s.course)}
        {section('ipd.treatment', s.treatment)}
        {section('ipd.condition', s.condition)}
        {section('ipd.medications', s.medications)}
        {section('ipd.advice', s.advice)}
        {s.follow_up_date ? section('opd.followUpIn', fmtDate(s.follow_up_date)) : null}
        <View style={{ marginTop: spacing.xxl, alignItems: 'flex-end' }}>
          <AppText color="textMuted">{t('hms.signature')}</AppText>
          {a.doctor_name ? <AppText>{a.doctor_name}</AppText> : null}
        </View>
      </PrintPage>
    </ScrollView>
  );
}
