import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ListRow,
  maxDeskWidth,
  Screen,
  spacing,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { Field, Row, Tabs } from '@/components/hms/ui';
import { VitalsLine, VitalsSheet } from '@/components/hms/vitals-sheet';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDate, fmtDateTime, inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Tab = 'overview' | 'visits' | 'vitals' | 'lab' | 'bills' | 'admissions';

/** One patient's record: details, visits, vitals, lab, bills, admissions, and actions. */
export default function PatientChartScreen() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can, clinicId } = useHms();
  const [tab, setTab] = useState<Tab>('overview');
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chart = useQuery({
    queryKey: ['patient-chart', id],
    queryFn: () => api.getPatientChart(id),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['patient-chart', id] });

  if (chart.isLoading) return <Loading />;
  if (!chart.data) return <Banner tone="danger">{errorText(chart.error)}</Banner>;
  const c = chart.data;
  const p = c.patient;

  const startConsult = async () => {
    setBusy(true);
    setError(null);
    try {
      const e = await api.startEncounter(clinicId, p.id);
      router.push(`/opd/${e.id}`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: 'overview', label: t('patients.tab.overview') },
    ...(c.clinical_access
      ? ([
          { value: 'visits', label: `${t('patients.tab.visits')} (${c.encounters.length})` },
          { value: 'vitals', label: t('patients.tab.vitals') },
        ] as const)
      : []),
    ...(c.lab_orders.length || can('lab')
      ? ([{ value: 'lab', label: t('patients.tab.lab') }] as const)
      : []),
    ...(c.billing_access ? ([{ value: 'bills', label: t('patients.tab.bills') }] as const) : []),
    { value: 'admissions', label: t('patients.tab.admissions') },
  ];

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: p.full_name }} />
      <PatientBanner
        patient={p}
        right={
          can('patients.write') ? (
            <Button
              variant="ghost"
              label={t('hms.edit')}
              onPress={() => router.push(`/patients/edit?id=${p.id}`)}
            />
          ) : null
        }
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Row>
        {can('vitals.write') ? (
          <Button
            label={`🩺 ${t('patients.startConsult')}`}
            onPress={startConsult}
            loading={busy}
          />
        ) : null}
        {can('vitals.write') ? (
          <Button
            variant="secondary"
            label={t('patients.recordVitals')}
            onPress={() => setVitalsOpen(true)}
          />
        ) : null}
        {can('patients.write') ? (
          <Button
            variant="secondary"
            label={t('appt.new')}
            onPress={() => router.push(`/appointments?patient=${p.id}`)}
          />
        ) : null}
        {can('billing') ? (
          <Button
            variant="secondary"
            label={t('hms.action.newBill')}
            onPress={() => router.push(`/bills/new?patient=${p.id}`)}
          />
        ) : null}
        {can('lab') || can('clinical.write') || can('billing') ? (
          <Button
            variant="secondary"
            label={t('hms.action.labOrder')}
            onPress={() => router.push(`/lab/new?patient=${p.id}`)}
          />
        ) : null}
        {can('ipd') ? (
          <Button
            variant="secondary"
            label={t('hms.action.admit')}
            onPress={() => router.push(`/ipd?admit=${p.id}`)}
          />
        ) : null}
        <Button
          variant="ghost"
          label={`🪪 ${t('patients.idCard')}`}
          onPress={() => router.push(`/print/patient/${p.id}`)}
        />
      </Row>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <Card>
          <Field label={t('patients.uhid')} value={p.uhid} />
          <Field
            label={t('patients.dob')}
            value={p.date_of_birth && !p.dob_is_estimate ? fmtDate(p.date_of_birth) : null}
          />
          <Field label={t('patients.guardian')} value={p.guardian_name} />
          <Field label={t('patients.phone')} value={p.phone} />
          <Field label={t('patients.email')} value={p.email} />
          <Field
            label={t('patients.address')}
            value={[p.address, p.city].filter(Boolean).join(', ')}
          />
          <Field label={t('patients.bloodGroup')} value={p.blood_group} />
          <Field label={t('patients.chronic')} value={p.chronic_conditions} />
          <Field
            label={t('patients.emergencyName')}
            value={[p.emergency_contact_name, p.emergency_contact_phone]
              .filter(Boolean)
              .join(' · ')}
          />
          <Field label={t('patients.notes')} value={p.notes} />
          <AppText variant="caption" color="textMuted">
            {t('patients.since', { date: fmtDate(p.created_at) })}
          </AppText>
          {!c.clinical_access ? (
            <Banner tone="info">{t('patients.noClinicalAccess')}</Banner>
          ) : null}
          {c.clinical_access && c.vitals[0] ? (
            <>
              <AppText variant="heading">{t('vitals.title')}</AppText>
              <VitalsLine v={c.vitals[0]} />
            </>
          ) : null}
        </Card>
      ) : null}

      {tab === 'visits' ? (
        c.encounters.length === 0 ? (
          <AppText color="textMuted">{t('hms.none')}</AppText>
        ) : (
          c.encounters.map((e) => (
            <Card key={e.id}>
              <View
                style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}
              >
                <AppText variant="heading">
                  {fmtDateTime(e.started_at)} · {e.doctor_name ?? ''}
                </AppText>
                <Badge
                  label={t(`opd.status.${e.status}` as MessageKey)}
                  tone={
                    e.status === 'completed'
                      ? 'success'
                      : e.status === 'open'
                        ? 'warning'
                        : 'neutral'
                  }
                />
              </View>
              <Field label={t('opd.complaint')} value={e.chief_complaint} />
              <Field label={t('opd.diagnosis')} value={e.diagnosis} />
              {e.prescription.length ? (
                <Field
                  label={t('opd.prescription')}
                  value={e.prescription
                    .map((i) =>
                      [i.name, i.frequency, i.duration_days ? `${i.duration_days}d` : null]
                        .filter(Boolean)
                        .join(' '),
                    )
                    .join('\n')}
                />
              ) : null}
              <Row>
                <Button
                  variant="ghost"
                  label={t('hms.open')}
                  onPress={() => router.push(`/opd/${e.id}`)}
                />
                {e.prescription.length ? (
                  <Button
                    variant="ghost"
                    label={t('opd.printRx')}
                    onPress={() => router.push(`/print/prescription/${e.id}`)}
                  />
                ) : null}
              </Row>
            </Card>
          ))
        )
      ) : null}

      {tab === 'vitals' ? (
        <Card>
          {c.vitals.length === 0 ? <AppText color="textMuted">{t('vitals.none')}</AppText> : null}
          {c.vitals.map((v) => (
            <VitalsLine key={v.id} v={v} />
          ))}
        </Card>
      ) : null}

      {tab === 'lab' ? (
        c.lab_orders.length === 0 ? (
          <AppText color="textMuted">{t('hms.none')}</AppText>
        ) : (
          c.lab_orders.map((o) => (
            <ListRow
              key={o.id}
              title={`${o.order_no} · ${o.tests.join(', ')}`}
              subtitle={`${fmtDateTime(o.ordered_at)} · ${t(`lab.status.${o.status}` as MessageKey)}`}
              onPress={() => router.push(`/lab/${o.id}`)}
            />
          ))
        )
      ) : null}

      {tab === 'bills' ? (
        c.bills.length === 0 ? (
          <AppText color="textMuted">{t('hms.none')}</AppText>
        ) : (
          c.bills.map((b) => (
            <ListRow
              key={b.id}
              title={`${b.bill_no} · ${inr(b.total_paise)}`}
              subtitle={`${fmtDate(b.created_at)} · ${t(`bills.status.${b.status}` as MessageKey)}${
                b.status !== 'cancelled' && b.total_paise > b.paid_paise
                  ? ` · ${t('bills.due')} ${inr(b.total_paise - b.paid_paise)}`
                  : ''
              }`}
              onPress={() => router.push(`/bills/${b.id}`)}
            />
          ))
        )
      ) : null}

      {tab === 'admissions' ? (
        c.admissions.length === 0 ? (
          <AppText color="textMuted">{t('hms.none')}</AppText>
        ) : (
          c.admissions.map((a) => (
            <ListRow
              key={a.id}
              title={`${a.admission_no} · ${fmtDate(a.admitted_at)}`}
              subtitle={[
                a.discharged_at
                  ? t('ipd.dischargedOn', { date: fmtDate(a.discharged_at) })
                  : t('ipd.admitted'),
                a.final_diagnosis,
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={can('ipd') ? () => router.push(`/ipd/${a.id}`) : undefined}
            />
          ))
        )
      ) : null}

      <VitalsSheet
        visible={vitalsOpen}
        onClose={() => setVitalsOpen(false)}
        save={(data) => api.recordVitals(p.id, data)}
        onSaved={refresh}
      />
    </Screen>
  );
}
