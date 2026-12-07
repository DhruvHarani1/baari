import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Card, maxDeskWidth, Screen, SectionTitle } from '@baari/ui';
import { Loading } from '@/components/loading';
import { Grid, Row, Stat, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Range = 'today' | '7' | 'month';

/** Money received, billed and outstanding, with breakdowns. */
export default function Collections() {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId, today } = useHms();
  const [range, setRange] = useState<Range>('today');
  const from =
    range === 'today' ? today : range === '7' ? addDays(today, -6) : `${today.slice(0, 8)}01`;
  const report = useQuery({
    queryKey: ['collections', clinicId, from, today],
    enabled: !!clinicId,
    queryFn: () => api.getCollectionReport(clinicId, from, today),
  });
  const r = report.data;
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('hreports.title') }} />
      <Tabs
        tabs={[
          { value: 'today', label: t('hms.todayButton') },
          { value: '7', label: t('hreports.last7') },
          { value: 'month', label: t('hreports.thisMonth') },
        ]}
        value={range}
        onChange={setRange}
      />
      <AppText color="textMuted">
        {t('hreports.range', { from: fmtDate(from), to: fmtDate(today) })}
      </AppText>
      {report.isLoading ? <Loading /> : null}
      {report.error ? <Banner tone="warning">{errorText(report.error)}</Banner> : null}
      {r ? (
        <>
          <Grid min={220}>
            <Stat label={t('hreports.received')} value={inr(r.received_paise)} tone="success" />
            <Stat
              label={t('hreports.billed', { count: r.bills_count })}
              value={inr(r.billed_paise)}
            />
            <Stat label={t('hreports.refunded')} value={inr(r.refunded_paise)} />
            <Stat
              label={t('hreports.outstanding')}
              value={inr(r.outstanding_paise)}
              tone={r.outstanding_paise > 0 ? 'warning' : 'neutral'}
              onPress={() => router.push('/bills?unpaid=1')}
            />
          </Grid>
          <View style={{ gap: 16 }}>
            <Breakdown
              title={t('hreports.byMethod')}
              rows={Object.entries(r.by_method).map(([k, v]) => [
                t(`bills.method.${k}` as MessageKey),
                v ?? 0,
              ])}
            />
            <Breakdown
              title={t('hreports.byCategory')}
              rows={Object.entries(r.billed_by_category).map(([k, v]) => [
                t(`bills.category.${k}` as MessageKey),
                v ?? 0,
              ])}
            />
            <Breakdown
              title={t('hreports.byStaff')}
              rows={r.by_staff.map((s) => [s.name, s.amount_paise])}
            />
          </View>
          <Button
            variant="secondary"
            label={t('hreports.unpaidBills')}
            onPress={() => router.push('/bills?unpaid=1')}
          />
        </>
      ) : null}
    </Screen>
  );
}

function Breakdown({ title, rows }: { title: string; rows: [string, number][] }) {
  const t = useT();
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      {rows.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {rows
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => (
          <View key={label} style={{ gap: 4 }}>
            <Row>
              <AppText style={{ flex: 1 }}>{label}</AppText>
              <AppText variant="label">{inr(value)}</AppText>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: '#E2E8F0' }}>
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${(Math.abs(value) / max) * 100}%`,
                  backgroundColor: '#0F766E',
                }}
              />
            </View>
          </View>
        ))}
    </Card>
  );
}
