import { StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { modulesFor } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  colors,
  maxDeskWidth,
  radius,
  Screen,
  SectionTitle,
  spacing,
} from '@baari/ui';
import { SubscriptionBanner } from '@/components/subscription-banner';
import { Grid, Row, Stat, Tile } from '@/components/hms/ui';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, inr, useHms } from '@/lib/hms';
import { MODULE_ROUTES } from '@/lib/hms-nav';
import { useT } from '@/lib/i18n';

/** Hospital home: today's numbers for this role, quick actions and all modules. */
export default function HospitalHome() {
  const t = useT();
  const errorText = useErrorText();
  const { activeClinic } = useAuth();
  const { clinicId, role, can, today, myName } = useHms();
  const dash = useQuery({
    queryKey: ['hospital-dashboard', clinicId],
    enabled: !!clinicId,
    queryFn: () => api.getHospitalDashboard(clinicId),
    refetchInterval: 60_000,
  });
  const d = dash.data;
  const showAppts = can('patients.write') || can('clinical.read');
  const appts = useQuery({
    queryKey: ['appointments', clinicId, today, null],
    enabled: !!clinicId && showAppts,
    queryFn: () => api.listAppointments(clinicId, today),
  });
  const ot = useQuery({
    queryKey: ['surgeries', clinicId, today],
    enabled: !!clinicId && can('ipd'),
    queryFn: () => api.listSurgeries(clinicId, today),
  });
  const er = useQuery({
    queryKey: ['emergency', clinicId],
    enabled: !!clinicId && showAppts,
    queryFn: () => api.listEmergency(clinicId),
    refetchInterval: 60_000,
  });
  const erOpen = (er.data ?? []).filter((c) => c.status === 'open');
  const erRed = erOpen.filter((c) => c.triage === 'red').length;
  const apptsOpen = (appts.data ?? []).filter(
    (a) => a.status === 'booked' || a.status === 'arrived',
  );
  const go = (href: string) => () => router.push(href as never);
  if (!activeClinic) return null;

  const stats = d
    ? [
        <Stat
          key="opd"
          label={t('hms.kpi.opdTokens')}
          value={d.opd_tokens}
          hint={t('hms.kpi.waiting', { count: d.opd_waiting })}
          tone="primary"
          onPress={go('/queue')}
        />,
        er.data && er.data.length ? (
          <Stat
            key="er"
            label={t('er.title')}
            value={erOpen.length}
            hint={erRed ? `${t('er.count.red')}: ${erRed}` : null}
            tone={erRed ? 'danger' : 'neutral'}
            onPress={go('/emergency')}
          />
        ) : null,
        appts.data ? (
          <Stat
            key="appts"
            label={t('appt.title')}
            value={appts.data.filter((a) => a.status !== 'cancelled').length}
            hint={t('hms.kpi.waiting', { count: apptsOpen.length })}
            onPress={go('/appointments')}
          />
        ) : null,
        ot.data && ot.data.theatres.length ? (
          <Stat
            key="ot"
            label={t('ot.title')}
            value={ot.data.surgeries.filter((x) => x.status !== 'cancelled').length}
            onPress={go('/ot')}
          />
        ) : null,
        d.consultations_today != null ? (
          <Stat
            key="consult"
            label={t('hms.kpi.consultations')}
            value={d.consultations_today}
            onPress={can('clinical.read') ? go('/opd') : undefined}
          />
        ) : null,
        d.patients_new_today != null ? (
          <Stat
            key="patients"
            label={t('hms.kpi.newPatients')}
            value={d.patients_new_today}
            hint={t('hms.kpi.totalPatients', { count: d.patients_total ?? 0 })}
            onPress={go('/patients')}
          />
        ) : null,
        d.beds_total > 0 ? (
          <Stat
            key="beds"
            label={t('hms.kpi.beds')}
            value={t('hms.kpi.bedsOf', { occupied: d.beds_occupied, total: d.beds_total })}
            hint={d.beds_cleaning ? t('hms.kpi.bedsCleaning', { count: d.beds_cleaning }) : null}
            tone={d.beds_occupied / d.beds_total > 0.85 ? 'warning' : 'success'}
            onPress={can('ipd') ? go('/ipd') : undefined}
          />
        ) : null,
        d.inpatients != null ? (
          <Stat
            key="ipd"
            label={t('hms.kpi.inpatients')}
            value={d.inpatients}
            hint={t('hms.kpi.admissionsToday', {
              admitted: d.admissions_today ?? 0,
              discharged: d.discharges_today ?? 0,
            })}
            onPress={can('ipd') ? go('/ipd') : undefined}
          />
        ) : null,
        d.lab_pending != null ? (
          <Stat
            key="lab"
            label={t('hms.kpi.lab')}
            value={d.lab_pending}
            hint={t('hms.kpi.labDone', { count: d.lab_completed_today ?? 0 })}
            tone={d.lab_pending > 0 ? 'warning' : 'neutral'}
            onPress={go('/lab')}
          />
        ) : null,
        d.low_stock != null ? (
          <Stat
            key="stock"
            label={t('hms.kpi.pharmacy')}
            value={d.low_stock}
            hint={t('hms.kpi.expiring', { count: d.expiring_soon ?? 0 })}
            tone={d.low_stock > 0 ? 'danger' : 'neutral'}
            onPress={go('/pharmacy')}
          />
        ) : null,
        d.collected_today_paise != null ? (
          <Stat
            key="money"
            label={t('hms.kpi.collected')}
            value={inr(d.collected_today_paise)}
            hint={t('hms.kpi.billed', { amount: inr(d.billed_today_paise) })}
            tone="success"
            onPress={can('reports') || can('billing') ? go('/collections') : undefined}
          />
        ) : null,
        d.outstanding_paise != null ? (
          <Stat
            key="due"
            label={t('hms.kpi.outstanding')}
            value={inr(d.outstanding_paise)}
            tone={d.outstanding_paise > 0 ? 'warning' : 'neutral'}
            onPress={go('/bills?unpaid=1')}
          />
        ) : null,
      ].filter(Boolean)
    : [];

  const actions = [
    can('patients.write') && { label: t('hms.action.register'), href: '/patients/edit' },
    can('patients.write') && { label: t('appt.new'), href: '/appointments?book=1' },
    can('patients.write') && { label: `🚑 ${t('er.register')}`, href: '/emergency?register=1' },
    can('billing') && { label: t('hms.action.newBill'), href: '/bills/new' },
    can('ipd') && { label: t('hms.action.admit'), href: '/ipd' },
    (can('lab') || can('clinical.write')) && { label: t('hms.action.labOrder'), href: '/lab/new' },
    can('pharmacy') && { label: t('hms.action.dispense'), href: '/pharmacy/dispense' },
    (can('reports') || can('setup')) && { label: t('analytics.open'), href: '/analytics' },
  ].filter(Boolean) as { label: string; href: string }[];

  const revenue = d?.revenue_7d ?? [];
  const maxRevenue = Math.max(1, ...revenue.map((r) => r.amount_paise));

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: activeClinic.name }} />
      <SubscriptionBanner />
      <View>
        <AppText variant="title">{t('hms.greeting', { name: firstName(myName) })}</AppText>
        <AppText color="textMuted">
          {t('hms.today', { date: fmtDate(today) })} · {t(`role.${role}` as MessageKey)}
        </AppText>
      </View>
      {dash.error ? <Banner tone="warning">{errorText(dash.error)}</Banner> : null}
      {stats.length ? <Grid min={230}>{stats}</Grid> : null}

      {revenue.length ? (
        <Card>
          <AppText variant="heading">{t('hms.revenue7d')}</AppText>
          <View style={styles.chart} accessibilityRole="image">
            {revenue.map((r) => (
              <View key={r.date} style={styles.barCol}>
                <AppText variant="caption" color="textMuted" numberOfLines={1}>
                  {r.amount_paise ? inr(r.amount_paise).replace(/\.\d+$/, '') : ''}
                </AppText>
                <View
                  style={[
                    styles.bar,
                    { height: Math.max(4, (r.amount_paise / maxRevenue) * 120) },
                    r.date === today && { backgroundColor: colors.primary },
                  ]}
                />
                <AppText variant="caption" color="textMuted">
                  {new Date(`${r.date}T00:00:00+05:30`).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    timeZone: 'Asia/Kolkata',
                  })}
                </AppText>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {actions.length ? (
        <>
          <SectionTitle>{t('hms.quickActions')}</SectionTitle>
          <Row>
            {actions.map((a) => (
              <View key={a.href} style={{ minWidth: 180, flexGrow: 1 }}>
                <Button variant="secondary" label={a.label} onPress={go(a.href)} />
              </View>
            ))}
          </Row>
        </>
      ) : null}

      <SectionTitle>{t('hms.modules')}</SectionTitle>
      <Grid min={260} phoneCols={1}>
        {modulesFor(role).map((m) => (
          <Tile
            key={m}
            icon={MODULE_ROUTES[m].icon}
            title={t(`hms.module.${m}` as MessageKey)}
            hint={t(`hms.module.${m}.hint` as MessageKey)}
            onPress={go(MODULE_ROUTES[m].href)}
          />
        ))}
        <Tile icon="🔧" title={t('hms.module.settings')} onPress={go('/settings')} />
      </Grid>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, height: 170 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: '70%', backgroundColor: colors.primarySoft, borderRadius: radius.sm },
});

/** "Dr. Anil Sharma" → "Dr. Anil"; "Pooja (Reception)" → "Pooja". */
function firstName(full: string): string {
  const words = full.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return /^(dr|mr|mrs|ms|prof)\.?$/i.test(words[0]!) && words[1]
    ? `${words[0]} ${words[1]}`
    : words[0]!;
}
