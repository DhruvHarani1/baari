import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Surgery } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Card, Screen, Sheet, TextField } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PatientBanner } from '@/components/hms/patient-banner';
import { SurgeryForm, surgeryTone } from '@/components/hms/surgery-form';
import { Field, Row, StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, fmtTime, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** One surgery: details, start / complete with operative notes / cancel, edit, print. */
export default function SurgeryDetail() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { clinicId, today, can } = useHms();
  const surgery = useQuery({ queryKey: ['surgery', id], queryFn: () => api.getSurgery(id) });
  const theatres = useQuery({
    queryKey: ['surgeries', clinicId, today],
    enabled: !!clinicId,
    queryFn: () => api.listSurgeries(clinicId, today),
  });
  const [sheet, setSheet] = useState<'complete' | 'cancel' | 'edit' | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (surgery.isLoading) return <Loading />;
  if (!surgery.data) return <Banner tone="danger">{errorText(surgery.error)}</Banner>;
  const s = surgery.data;

  const apply = (next: Surgery) => {
    queryClient.setQueryData(['surgery', id], next);
    void queryClient.invalidateQueries({ queryKey: ['surgeries'] });
    setSheet(null);
  };
  const run = async (fn: () => Promise<Surgery>) => {
    setBusy(true);
    setError(null);
    try {
      apply(await fn());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={900}>
      <Stack.Screen options={{ title: s.surgery_no }} />
      <PatientBanner patient={s.patient} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <Row>
          <AppText variant="title" style={{ flex: 1 }}>
            {s.procedure}
          </AppText>
          <StatusBadge
            label={t(`ot.status.${s.status}` as MessageKey)}
            tone={surgeryTone(s.status)}
          />
        </Row>
        <Field
          label={t('ot.theatre')}
          value={`${s.theatre} · ${fmtDateTime(s.scheduled_at)}–${fmtTime(s.ends_at)}`}
        />
        <Field label={t('ot.surgeon')} value={s.surgeon_name} />
        <Field
          label={t('ot.anaesthesia')}
          value={[s.anaesthesia, s.anaesthetist].filter(Boolean).join(' · ')}
        />
        <Field label={t('ot.assistants')} value={s.assistants} />
        {s.admission_no ? <Field label={t('ipd.title')} value={s.admission_no} /> : null}
        {s.started_at ? (
          <Field label={t('ot.status.in_progress')} value={fmtDateTime(s.started_at)} />
        ) : null}
        {s.ended_at ? (
          <Field label={t('ot.status.completed')} value={fmtDateTime(s.ended_at)} />
        ) : null}
        {s.pre_op_notes ? <Field label={t('ot.preOp')} value={s.pre_op_notes} /> : null}
        {s.operative_notes ? <Field label={t('ot.operative')} value={s.operative_notes} /> : null}
        {s.cancel_reason ? <Field label={t('ot.cancel')} value={s.cancel_reason} /> : null}
      </Card>
      <Row>
        {can('ipd') && s.status === 'scheduled' ? (
          <Button
            label={t('ot.start')}
            loading={busy}
            onPress={() => run(() => api.setSurgeryStatus(s.id, 'in_progress'))}
          />
        ) : null}
        {can('ipd') &&
        (s.status === 'in_progress' || (s.status === 'completed' && can('clinical.write'))) ? (
          <Button
            variant={s.status === 'completed' ? 'secondary' : 'primary'}
            label={s.status === 'completed' ? t('ot.operative') : t('ot.complete')}
            onPress={() => {
              setText(s.operative_notes ?? '');
              setSheet('complete');
            }}
          />
        ) : null}
        {can('ipd') && s.status === 'scheduled' ? (
          <Button variant="secondary" label={t('ot.edit')} onPress={() => setSheet('edit')} />
        ) : null}
        {s.status === 'completed' && can('clinical.read') ? (
          <Button
            variant="secondary"
            label={`🖨️ ${t('ot.print')}`}
            onPress={() => router.push(`/print/ot/${s.id}`)}
          />
        ) : null}
        {s.admission_id && can('ipd') ? (
          <Button
            variant="ghost"
            label={t('ipd.title')}
            onPress={() => router.push(`/ipd/${s.admission_id}`)}
          />
        ) : null}
        {can('ipd') && (s.status === 'scheduled' || s.status === 'in_progress') ? (
          <Button
            variant="ghost"
            label={t('ot.cancel')}
            onPress={() => {
              setText('');
              setSheet('cancel');
            }}
          />
        ) : null}
      </Row>
      <Sheet visible={sheet === 'complete'} onClose={() => setSheet(null)} title={t('ot.complete')}>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {can('clinical.write') ? (
          <TextField
            label={t('ot.operative')}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={5000}
          />
        ) : null}
        <Button
          label={t('ot.complete')}
          loading={busy}
          onPress={() =>
            run(() =>
              api.setSurgeryStatus(
                s.id,
                'completed',
                can('clinical.write') && text.trim() ? text.trim() : undefined,
              ),
            )
          }
        />
      </Sheet>
      <Sheet visible={sheet === 'cancel'} onClose={() => setSheet(null)} title={t('ot.cancel')}>
        <TextField
          label={t('appt.cancelReason')}
          value={text}
          onChangeText={setText}
          maxLength={300}
        />
        <Button
          label={t('ot.cancel')}
          loading={busy}
          onPress={() => run(() => api.setSurgeryStatus(s.id, 'cancelled', text))}
        />
      </Sheet>
      <Sheet visible={sheet === 'edit'} onClose={() => setSheet(null)} title={t('ot.edit')}>
        {sheet === 'edit' ? (
          <SurgeryForm
            theatres={(theatres.data?.theatres ?? []).filter((x) => x.is_active)}
            surgery={s}
            defaultDate={today}
            onSaved={apply}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
