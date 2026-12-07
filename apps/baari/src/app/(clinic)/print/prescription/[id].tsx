import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PrintInfo, PrintPage } from '@/components/hms/print-page';
import { Table } from '@/components/hms/ui';
import { vitalsSummary } from '@/components/hms/vitals-sheet';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, useAgeSex } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Printable prescription (OPD slip). */
export default function PrintPrescription() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { id } = useLocalSearchParams<{ id: string }>();
  const enc = useQuery({ queryKey: ['encounter', id], queryFn: () => api.getEncounter(id) });
  if (enc.isLoading) return <Loading />;
  if (!enc.data) return <Banner tone="danger">{errorText(enc.error)}</Banner>;
  const e = enc.data;
  const d = e.doctor;
  return (
    <ScrollView>
      <PrintPage title={t('opd.rxTitle')} clinic={e.clinic}>
        {d ? (
          <View>
            <AppText variant="heading">{d.display_name}</AppText>
            <AppText variant="caption" color="textMuted">
              {[d.qualification, d.speciality].filter(Boolean).join(' · ')}
              {d.registration_number
                ? ` · Reg. ${d.registration_number}${d.registration_council ? ` (${d.registration_council})` : ''}`
                : ''}
            </AppText>
          </View>
        ) : null}
        <PrintInfo
          items={[
            [t('patients.name'), e.patient.full_name],
            [t('patients.uhid'), e.patient.uhid],
            [`${t('patients.age')} / ${t('patients.sex')}`, ageSex(e.patient)],
            [t('hms.date'), fmtDate(e.completed_at ?? e.started_at)],
            ['OPD', e.encounter_no],
            [t('patients.phone'), e.patient.phone],
          ]}
        />
        {e.patient.allergies ? (
          <AppText color="danger" variant="label">
            {t('patients.allergyBadge', { allergies: e.patient.allergies })}
          </AppText>
        ) : null}
        {e.vitals ? <AppText variant="caption">{vitalsSummary(e.vitals, t)}</AppText> : null}
        {e.chief_complaint ? (
          <AppText>
            <AppText variant="label">{t('opd.complaint')}: </AppText>
            {e.chief_complaint}
          </AppText>
        ) : null}
        {e.examination ? (
          <AppText>
            <AppText variant="label">{t('opd.examination')}: </AppText>
            {e.examination}
          </AppText>
        ) : null}
        {e.diagnosis ? (
          <AppText>
            <AppText variant="label">{t('opd.diagnosis')}: </AppText>
            {e.diagnosis}
          </AppText>
        ) : null}
        <AppText variant="title">℞</AppText>
        {e.prescription.length ? (
          <Table
            columns={[
              { label: '#', flex: 0.3 },
              { label: t('opd.medicine'), flex: 3 },
              { label: t('opd.frequency'), flex: 1.2 },
              { label: t('opd.duration'), flex: 0.8 },
              { label: t('opd.instructions'), flex: 2.5 },
            ]}
            rows={e.prescription.map((i, n) => [
              String(n + 1),
              <View key="m">
                <AppText variant="label">{i.name}</AppText>
                {i.dose ? <AppText variant="caption">{i.dose}</AppText> : null}
              </View>,
              i.frequency ?? '',
              i.duration_days ? String(i.duration_days) : '',
              [i.timing, i.instructions].filter(Boolean).join(' · '),
            ])}
          />
        ) : null}
        {e.lab_orders.length ? (
          <AppText>
            <AppText variant="label">{t('lab.chooseTests')}: </AppText>
            {e.lab_orders.flatMap((o) => o.tests).join(', ')}
          </AppText>
        ) : null}
        {e.advice ? (
          <AppText>
            <AppText variant="label">{t('opd.advice')}: </AppText>
            {e.advice}
          </AppText>
        ) : null}
        {e.follow_up_date ? (
          <AppText variant="label">
            {t('opd.followUpIn')}: {fmtDate(e.follow_up_date)}
          </AppText>
        ) : null}
        <View style={{ marginTop: spacing.xxxl, alignItems: 'flex-end' }}>
          <AppText color="textMuted">{t('opd.doctorSign')}</AppText>
          <AppText variant="label">{d?.display_name ?? ''}</AppText>
        </View>
      </PrintPage>
    </ScrollView>
  );
}
