import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Card, maxDeskWidth, Screen, SectionTitle } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Breakdown } from '@/components/hms/breakdown';
import { Grid, Stat, Table, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { exportCsv } from '@/lib/csv';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Range = '7' | '30' | '90';
const count = (n: number) => String(n);

/** Owner's view of how the hospital is doing: footfall, beds, doctors, departments, lab, diagnoses. */
export default function Analytics() {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId, today } = useHms();
  const [range, setRange] = useState<Range>('7');
  const from = addDays(today, -(Number(range) - 1));
  const report = useQuery({
    queryKey: ['analytics', clinicId, from, today],
    enabled: !!clinicId,
    queryFn: () => api.getHospitalAnalytics(clinicId, from, today),
  });
  const r = report.data;
  const tt = r?.totals;
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('analytics.title') }} />
      <Tabs
        tabs={[
          { value: '7', label: t('hreports.last7') },
          { value: '30', label: t('analytics.last30') },
          { value: '90', label: t('analytics.last90') },
        ]}
        value={range}
        onChange={setRange}
      />
      <AppText color="textMuted">
        {t('hreports.range', { from: fmtDate(from), to: fmtDate(today) })}
      </AppText>
      {report.isLoading ? <Loading /> : null}
      {report.error ? <Banner tone="warning">{errorText(report.error)}</Banner> : null}
      {r && tt ? (
        <>
          <Grid min={180}>
            <Stat label={t('analytics.consultations')} value={count(tt.consultations)} />
            <Stat label={t('analytics.newPatients')} value={count(tt.new_patients)} />
            <Stat
              label={t('analytics.appointments', { noShows: tt.no_shows })}
              value={count(tt.appointments)}
              onPress={() => router.push('/appointments')}
            />
            <Stat label={t('analytics.revenue')} value={inr(tt.revenue_paise)} tone="success" />
            <Stat label={t('analytics.admissions')} value={count(tt.admissions)} />
            <Stat label={t('analytics.discharges')} value={count(tt.discharges)} />
            <Stat
              label={t('analytics.avgStay')}
              value={
                tt.avg_stay_days != null ? t('analytics.days', { count: tt.avg_stay_days }) : '—'
              }
            />
            <Stat
              label={t('analytics.occupancy', { beds: tt.beds })}
              value={tt.occupancy_pct != null ? `${tt.occupancy_pct}%` : '—'}
              tone={tt.occupancy_pct != null && tt.occupancy_pct >= 90 ? 'warning' : 'neutral'}
            />
            <Stat label={t('analytics.surgeries')} value={count(tt.surgeries)} />
            <Stat label={t('analytics.labTests')} value={count(tt.lab_tests)} />
          </Grid>
          <View style={{ gap: 16 }}>
            <Breakdown
              title={t('analytics.byDoctor')}
              rows={r.by_doctor.map((d) => [d.name, d.consultations])}
              format={count}
            />
            <Breakdown
              title={t('analytics.byCategory')}
              rows={Object.entries(r.revenue_by_category).map(([k, v]) => [
                t(`bills.category.${k}` as MessageKey),
                v ?? 0,
              ])}
            />
            <Breakdown
              title={t('analytics.topTests')}
              rows={r.top_tests.map((x) => [x.name, x.count])}
              format={count}
            />
            {r.top_diagnoses ? (
              <Breakdown
                title={t('analytics.topDiagnoses')}
                rows={r.top_diagnoses.map((x) => [x.name, x.count])}
                format={count}
              />
            ) : null}
            <Card>
              <SectionTitle>{t('analytics.daily')}</SectionTitle>
              <Table
                columns={[
                  { label: t('analytics.col.date'), flex: 2 },
                  { label: t('analytics.col.opd'), align: 'right' },
                  { label: t('analytics.col.new'), align: 'right' },
                  { label: t('analytics.col.ipd'), align: 'right' },
                  { label: t('analytics.col.revenue'), flex: 2, align: 'right' },
                ]}
                rows={[...r.daily]
                  .reverse()
                  .map((d) => [
                    fmtDate(d.date),
                    d.consultations,
                    d.new_patients,
                    d.admissions,
                    inr(d.revenue_paise),
                  ])}
              />
            </Card>
          </View>
          <Button
            variant="secondary"
            label={t('export.csv')}
            onPress={() =>
              exportCsv(`analytics-${from}-${today}.csv`, [
                ['Date', 'OPD consultations', 'New patients', 'Admissions', 'Received (INR)'],
                ...r.daily.map((d) => [
                  d.date,
                  d.consultations,
                  d.new_patients,
                  d.admissions,
                  d.revenue_paise / 100,
                ]),
              ])
            }
          />
        </>
      ) : null}
    </Screen>
  );
}
