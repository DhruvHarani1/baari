import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { BedBoardWard, BedStatus, PatientBrief } from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  colors,
  ListRow,
  maxDeskWidth,
  radius,
  Screen,
  SectionTitle,
  Sheet,
  spacing,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { PatientSearch } from '@/components/hms/patient-picker';
import { PaymentFields, type PaymentDraft } from '@/components/hms/payment-fields';
import { Grid, Row, Stat, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { dayNumber, fmtDate, fmtDateTime, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Bed = BedBoardWard['beds'][number];
type Tab = 'board' | 'admitted' | 'discharged';

const bedColor: Record<BedStatus, string> = {
  available: '#DCFCE7',
  occupied: '#DBEAFE',
  cleaning: '#FEF3C7',
  maintenance: '#E5E7EB',
  reserved: '#F3E8FF',
};

/** In-patients: live bed board by ward, admitted list, admit / bed status actions. ?admit=<patientId> starts admitting. */
export default function Ipd() {
  const t = useT();
  const errorText = useErrorText();
  const { admit } = useLocalSearchParams<{ admit?: string }>();
  const { clinicId, can } = useHms();
  const [tab, setTab] = useState<Tab>('board');
  const [bed, setBed] = useState<Bed | null>(null);
  const board = useQuery({
    queryKey: ['bed-board', clinicId],
    enabled: !!clinicId,
    refetchInterval: 30_000,
    queryFn: () => api.getBedBoard(clinicId),
  });
  const list = useQuery({
    queryKey: ['admissions', clinicId, tab],
    enabled: !!clinicId && tab !== 'board',
    queryFn: () => api.listAdmissions(clinicId, tab === 'admitted' ? 'admitted' : 'discharged'),
  });
  const preset = useQuery({
    queryKey: ['patient-chart', admit],
    enabled: !!admit,
    queryFn: () => api.getPatientChart(admit!),
  });
  const wards = (board.data ?? []).filter((w) => w.is_active);
  const beds = wards.flatMap((w) => w.beds.filter((b) => b.is_active));
  const count = (s: BedStatus) => beds.filter((b) => b.status === s).length;

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('ipd.title') }} />
      {admit && preset.data ? (
        <>
          <PatientBanner patient={preset.data.patient} />
          <Banner tone="info">{t('ipd.chooseBed')}</Banner>
        </>
      ) : null}
      {board.error ? <Banner tone="danger">{errorText(board.error)}</Banner> : null}
      <Grid min={160}>
        <Stat label={t('ipd.bedStatus.available')} value={count('available')} tone="success" />
        <Stat
          label={t('ipd.bedStatus.occupied')}
          value={count('occupied')}
          tone="primary"
          onPress={() => setTab('admitted')}
        />
        <Stat label={t('ipd.bedStatus.cleaning')} value={count('cleaning')} tone="warning" />
        <Stat label={t('ipd.bedStatus.reserved')} value={count('reserved')} />
      </Grid>
      <Tabs
        tabs={[
          { value: 'board', label: t('ipd.bedBoard') },
          { value: 'admitted', label: t('ipd.admitted') },
          { value: 'discharged', label: t('ipd.discharged') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'board' ? (
        <>
          {board.isLoading ? <Loading /> : null}
          {board.data && wards.length === 0 ? (
            <Card>
              <AppText color="textMuted">{t('ipd.empty')}</AppText>
              {can('setup') ? (
                <Button
                  variant="secondary"
                  label={t('setup.title')}
                  onPress={() => router.push('/setup')}
                />
              ) : null}
            </Card>
          ) : null}
          {wards.map((w) => (
            <View key={w.id} style={{ gap: spacing.sm }}>
              <SectionTitle>
                {`${w.name} · ${t(`setup.wardType.${w.type}` as MessageKey)}${w.floor ? ` · ${w.floor}` : ''}`}
              </SectionTitle>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {w.beds
                  .filter((b) => b.is_active)
                  .map((b) => (
                    <Pressable
                      key={b.id}
                      accessibilityRole="button"
                      onPress={() =>
                        b.admission ? router.push(`/ipd/${b.admission.id}`) : setBed(b)
                      }
                      style={({ pressed }) => ({
                        width: 150,
                        minHeight: 92,
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: bedColor[b.status],
                        borderWidth: 1,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                        gap: 2,
                      })}
                    >
                      <AppText variant="label">{`🛏️ ${b.label}`}</AppText>
                      {b.admission ? (
                        <>
                          <AppText numberOfLines={1}>{b.admission.patient_name}</AppText>
                          <AppText variant="caption" color="textMuted" numberOfLines={1}>
                            {`${t('ipd.dayCount', { count: dayNumber(b.admission.admitted_at) })}${b.admission.doctor_name ? ` · ${b.admission.doctor_name}` : ''}`}
                          </AppText>
                        </>
                      ) : (
                        <AppText variant="caption" color="textMuted">
                          {t(`ipd.bedStatus.${b.status}` as MessageKey)}
                        </AppText>
                      )}
                    </Pressable>
                  ))}
              </View>
            </View>
          ))}
        </>
      ) : (
        <>
          {list.isLoading ? <Loading /> : null}
          {list.data?.length === 0 ? (
            <AppText color="textMuted">{t('ipd.noAdmitted')}</AppText>
          ) : null}
          {(list.data ?? []).map((a) => (
            <ListRow
              key={a.id}
              title={`${a.patient.full_name} · ${a.admission_no}`}
              subtitle={[
                a.bed ? `${a.ward} / ${a.bed}` : null,
                a.status === 'admitted'
                  ? `${t('ipd.admittedOn', { date: fmtDate(a.admitted_at) })} · ${t('ipd.dayCount', { count: dayNumber(a.admitted_at) })}`
                  : t('ipd.dischargedOn', { date: fmtDateTime(a.discharged_at) }),
                a.doctor_name,
                a.reason,
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push(`/ipd/${a.id}`)}
            />
          ))}
        </>
      )}
      <Sheet
        visible={!!bed}
        onClose={() => setBed(null)}
        title={
          bed?.status === 'available' && can('ipd')
            ? t('ipd.admitTitle', { bed: bed.label })
            : t('ipd.bed', { label: bed?.label ?? '' })
        }
      >
        {bed ? (
          <BedSheet
            key={bed.id}
            bed={bed}
            presetPatient={preset.data?.patient ?? null}
            onDone={() => setBed(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function BedSheet({
  bed,
  presetPatient,
  onDone,
}: {
  bed: Bed;
  presetPatient: PatientBrief | null;
  onDone: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { clinicId, can } = useHms();
  const doctors = useClinicDoctors(clinicId);
  const [patient, setPatient] = useState<PatientBrief | null>(presetPatient);
  const [f, setF] = useState({
    doctor_id: '',
    reason: '',
    provisional_diagnosis: '',
    attendant_name: '',
    attendant_phone: '',
  });
  const [takeAdvance, setTakeAdvance] = useState(false);
  const [advance, setAdvance] = useState<PaymentDraft>({
    amount: '',
    method: 'cash',
    reference: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['bed-board'] });
    void queryClient.invalidateQueries({ queryKey: ['admissions'] });
    void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
  };
  const setStatus = async (status: BedStatus) => {
    setBusy(true);
    setError(null);
    try {
      await api.setBedStatus(bed.id, status);
      refresh();
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const admit = async () => {
    if (!patient) return;
    const amount = takeAdvance ? parseRupees(advance.amount) : null;
    if (takeAdvance && !amount) return setError(t('error.invalid_input'));
    setBusy(true);
    setError(null);
    try {
      const a = await api.admitPatient(clinicId, patient.id, bed.id, {
        doctor_id: f.doctor_id || undefined,
        reason: f.reason.trim() || undefined,
        provisional_diagnosis: f.provisional_diagnosis.trim() || undefined,
        attendant_name: f.attendant_name.trim() || undefined,
        attendant_phone: f.attendant_phone.trim() || undefined,
        advance: amount
          ? { amount_paise: amount, method: advance.method, reference: advance.reference }
          : undefined,
      });
      refresh();
      onDone();
      router.replace(`/ipd/${a.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const statusButtons: { status: BedStatus; label: string }[] = [
    ...(bed.status !== 'available'
      ? [
          {
            status: 'available' as const,
            label: t(bed.status === 'cleaning' ? 'ipd.markClean' : 'ipd.markAvailable'),
          },
        ]
      : []),
    ...(bed.status !== 'reserved'
      ? [{ status: 'reserved' as const, label: t('ipd.markReserved') }]
      : []),
    ...(bed.status !== 'maintenance'
      ? [{ status: 'maintenance' as const, label: t('ipd.markMaintenance') }]
      : []),
  ];

  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {bed.status === 'available' && can('ipd') ? (
        patient ? (
          <>
            <PatientBanner patient={patient} />
            <ChipGroup
              label={t('ipd.doctor')}
              options={(doctors.data ?? [])
                .filter((d) => d.is_active)
                .map((d) => ({ value: d.id, label: d.display_name }))}
              selected={f.doctor_id ? [f.doctor_id] : []}
              onToggle={(doctor_id) =>
                setF((x) => ({ ...x, doctor_id: x.doctor_id === doctor_id ? '' : doctor_id }))
              }
            />
            <TextField
              label={t('ipd.reason')}
              value={f.reason}
              onChangeText={(reason) => setF((x) => ({ ...x, reason }))}
              maxLength={300}
            />
            <TextField
              label={t('ipd.provisionalDx')}
              value={f.provisional_diagnosis}
              onChangeText={(provisional_diagnosis) =>
                setF((x) => ({ ...x, provisional_diagnosis }))
              }
              maxLength={300}
            />
            <TextField
              label={t('ipd.attendant')}
              value={f.attendant_name}
              onChangeText={(attendant_name) => setF((x) => ({ ...x, attendant_name }))}
              maxLength={100}
            />
            <TextField
              label={t('ipd.attendantPhone')}
              value={f.attendant_phone}
              onChangeText={(attendant_phone) => setF((x) => ({ ...x, attendant_phone }))}
              keyboardType="phone-pad"
              maxLength={15}
            />
            {can('billing') ? (
              <>
                <ToggleRow label={t('ipd.advance')} value={takeAdvance} onChange={setTakeAdvance} />
                {takeAdvance ? <PaymentFields value={advance} onChange={setAdvance} /> : null}
              </>
            ) : null}
            <Button label={t('ipd.admit')} onPress={admit} loading={busy} />
          </>
        ) : (
          <PatientSearch onPick={setPatient} />
        )
      ) : null}
      <Row>
        {can('ipd') && bed.status !== 'occupied'
          ? statusButtons.map((s) => (
              <Button
                key={s.status}
                variant="secondary"
                label={s.label}
                disabled={busy}
                onPress={() => setStatus(s.status)}
              />
            ))
          : null}
      </Row>
    </>
  );
}
