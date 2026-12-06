import { useState } from 'react';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { ReportRow } from '@baari/api';
import { zonedNow } from '@baari/core';
import { AppText, Banner, Card, ChipGroup, Screen, SectionTitle } from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Owner/doctor reports: per day and doctor (Clinic plan and up). */
export default function Reports() {
  const t = useT();
  const errorText = useErrorText();
  const { activeClinic } = useAuth();
  const [range, setRange] = useState<7 | 30>(7);
  const today = activeClinic ? zonedNow(activeClinic.timezone).date : '';
  const report = useQuery({
    queryKey: ['report', activeClinic?.id, range, today],
    enabled: !!activeClinic,
    queryFn: () => api.getClinicReport(activeClinic!.id, addDays(today, -(range - 1)), today),
  });

  const rows = report.data ?? [];
  const total = rows.reduce(
    (acc, r) => ({
      tokens: acc.tokens + r.tokens,
      seen: acc.seen + r.seen,
      noShows: acc.noShows + r.no_shows,
      cancelled: acc.cancelled + r.cancelled,
    }),
    { tokens: 0, seen: 0, noShows: 0, cancelled: 0 },
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: t('reports.title') }} />
      <ChipGroup
        options={[
          { value: 7 as const, label: t('reports.range7') },
          { value: 30 as const, label: t('reports.range30') },
        ]}
        selected={[range]}
        onToggle={setRange}
      />
      {report.isLoading ? <Loading /> : null}
      {report.error ? <Banner tone="warning">{errorText(report.error)}</Banner> : null}
      {report.data && rows.length === 0 ? (
        <AppText color="textMuted">{t('reports.empty')}</AppText>
      ) : null}
      {rows.length > 0 ? (
        <Card>
          <AppText variant="heading">{t('reports.total')}</AppText>
          <AppText>{t('reports.summary', total)}</AppText>
        </Card>
      ) : null}
      {rows.map((r) => (
        <DayRow key={`${r.date}-${r.doctor_id}`} row={r} />
      ))}
    </Screen>
  );
}

function DayRow({ row: r }: { row: ReportRow }) {
  const t = useT();
  return (
    <>
      <SectionTitle>
        {r.date} · {r.doctor_name}
      </SectionTitle>
      <AppText>
        {t('reports.summary', {
          tokens: r.tokens,
          seen: r.seen,
          noShows: r.no_shows,
          cancelled: r.cancelled,
        })}
      </AppText>
      <AppText color="textMuted">
        {t('reports.sources', { walkins: r.walkins, fromApp: r.from_app })}
      </AppText>
      {r.avg_wait_minutes !== null ? (
        <AppText color="textMuted">
          {t('reports.times', {
            wait: r.avg_wait_minutes,
            consult: r.avg_consult_minutes ?? '–',
          })}
        </AppText>
      ) : null}
    </>
  );
}
