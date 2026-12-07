import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ER_DISPOSITIONS, ER_TRIAGES, type ErCase, type ErDisposition } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  maxDeskWidth,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { ErRegisterForm, TriageBadge } from '@/components/hms/er-form';
import { Grid, LinkButton, Row, Stat, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Casualty board: open cases sickest first, register in one sheet (?register=1 opens it), re-triage, close with an outcome. */
export default function Emergency() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const queryClient = useQueryClient();
  const { clinicId, can } = useHms();
  const { register } = useLocalSearchParams<{ register?: string }>();
  const [registering, setRegistering] = useState(!!register);
  const [closing, setClosing] = useState<ErCase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['emergency', clinicId],
    enabled: !!clinicId,
    queryFn: () => api.listEmergency(clinicId),
    refetchInterval: 30_000,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['emergency'] });
    void queryClient.invalidateQueries({ queryKey: ['hospital-dashboard'] });
  };
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      refresh();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const rows = list.data ?? [];
  const open = rows.filter((c) => c.status === 'open');
  const closed = rows.filter((c) => c.status !== 'open');
  const now = list.dataUpdatedAt;
  const since = (iso: string) => {
    const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
    return mins < 60
      ? t('er.since', { minutes: mins })
      : t('er.sinceHours', { hours: Math.floor(mins / 60), minutes: mins % 60 });
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('er.title') }} />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {can('patients.write') ? (
        <Button label={`🚑 ${t('er.register')}`} onPress={() => setRegistering(true)} />
      ) : null}
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {list.data ? (
        <Grid min={150} phoneCols={3}>
          {ER_TRIAGES.map((tr) => {
            const n = open.filter((c) => c.triage === tr).length;
            return (
              <Stat
                key={tr}
                label={t(`er.count.${tr}` as MessageKey)}
                value={n}
                tone={
                  tr === 'red'
                    ? n
                      ? 'danger'
                      : 'neutral'
                    : tr === 'yellow' && n
                      ? 'warning'
                      : 'neutral'
                }
              />
            );
          })}
        </Grid>
      ) : null}
      {list.data ? (
        <SectionTitle>
          {open.length ? t('er.open', { count: open.length }) : t('er.empty')}
        </SectionTitle>
      ) : null}
      {open.map((c) => (
        <Card key={c.id}>
          <Row>
            <TriageBadge triage={c.triage} />
            <View style={{ flex: 1, minWidth: 180 }}>
              <AppText variant="label">{c.patient.full_name}</AppText>
              <AppText variant="caption" color="textMuted">
                {[
                  c.encounter_no,
                  c.patient.uhid,
                  ageSex(c.patient),
                  c.arrival_mode ? t(`er.arrival.${c.arrival_mode}` as MessageKey) : null,
                  since(c.started_at),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            {c.is_mlc ? <StatusBadge label={t('er.mlcBadge')} tone="danger" /> : null}
          </Row>
          {c.chief_complaint ? <AppText>{c.chief_complaint}</AppText> : null}
          <AppText variant="caption" color="textMuted">
            {`${t('er.doctor')}: ${c.doctor_name ?? t('er.noDoctor')}`}
          </AppText>
          {can('vitals.write') ? (
            <ChipGroup
              options={ER_TRIAGES.map((tr) => ({
                value: tr,
                label: t(`er.triage.${tr}` as MessageKey),
              }))}
              selected={c.triage ? [c.triage] : []}
              onToggle={(tr) => tr !== c.triage && void act(() => api.setEmergencyTriage(c.id, tr))}
            />
          ) : null}
          <Row>
            {can('clinical.read') ? (
              <Button
                variant="secondary"
                label={t('er.chart')}
                onPress={() => router.push(`/opd/${c.id}`)}
              />
            ) : null}
            {can('clinical.write') ? (
              <Button label={t('er.close')} onPress={() => setClosing(c)} />
            ) : null}
            <LinkButton
              label={t('er.patient')}
              onPress={() => router.push(`/patients/${c.patient.id}`)}
            />
          </Row>
        </Card>
      ))}
      {closed.length ? <SectionTitle>{t('er.closedToday')}</SectionTitle> : null}
      {closed.map((c) => (
        <Card key={c.id}>
          <Row>
            <TriageBadge triage={c.triage} />
            <View style={{ flex: 1, minWidth: 180 }}>
              <AppText variant="label">{c.patient.full_name}</AppText>
              <AppText variant="caption" color="textMuted">
                {[c.encounter_no, c.patient.uhid, fmtDateTime(c.completed_at), c.disposition_note]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            {c.disposition ? (
              <StatusBadge
                label={t(`er.disposition.${c.disposition}` as MessageKey)}
                tone={c.disposition === 'expired' ? 'danger' : 'neutral'}
              />
            ) : null}
          </Row>
          {c.disposition === 'admitted' && can('ipd') ? (
            <LinkButton
              label={t('er.admitNow')}
              onPress={() => router.push(`/ipd?admit=${c.patient.id}`)}
            />
          ) : null}
        </Card>
      ))}

      <Sheet visible={registering} onClose={() => setRegistering(false)} title={t('er.register')}>
        {registering ? (
          <ErRegisterForm
            onSaved={(c) => {
              setRegistering(false);
              setNotice(t('er.registered', { no: c.encounter_no }));
              refresh();
            }}
          />
        ) : null}
      </Sheet>
      <Sheet visible={!!closing} onClose={() => setClosing(null)} title={t('er.close')}>
        {closing ? (
          <CloseForm
            key={closing.id}
            erCase={closing}
            onDone={(c) => {
              setClosing(null);
              refresh();
              if (c.disposition === 'admitted' && can('ipd'))
                router.push(`/ipd?admit=${c.patient.id}`);
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function CloseForm({ erCase, onDone }: { erCase: ErCase; onDone: (c: ErCase) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [disposition, setDisposition] = useState<ErDisposition>('discharged');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <AppText variant="label">{`${erCase.patient.full_name} · ${erCase.encounter_no}`}</AppText>
      <ChipGroup
        label={t('er.outcome')}
        options={ER_DISPOSITIONS.map((d) => ({
          value: d,
          label: t(`er.disposition.${d}` as MessageKey),
        }))}
        selected={[disposition]}
        onToggle={setDisposition}
      />
      <TextField label={t('er.note')} value={note} onChangeText={setNote} maxLength={1000} />
      <Button
        label={t('er.close')}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try {
            onDone(await api.closeEmergency(erCase.id, disposition, note.trim() || undefined));
          } catch (e) {
            setError(errorText(e));
            setBusy(false);
          }
        }}
      />
    </>
  );
}
