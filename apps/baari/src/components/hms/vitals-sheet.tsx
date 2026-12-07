import { useState } from 'react';
import { View } from 'react-native';
import type { Vitals, VitalsInput } from '@baari/api';
import { bmi } from '@baari/core';
import { AppText, Banner, Button, Sheet, TextField, spacing } from '@baari/ui';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, numberOrUndefined } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const FIELDS: { key: keyof VitalsInput; label: Parameters<ReturnType<typeof useT>>[0] }[] = [
  { key: 'temperature_c', label: 'vitals.temperature' },
  { key: 'pulse', label: 'vitals.pulse' },
  { key: 'bp_systolic', label: 'vitals.bpSystolic' },
  { key: 'bp_diastolic', label: 'vitals.bpDiastolic' },
  { key: 'spo2', label: 'vitals.spo2' },
  { key: 'respiratory_rate', label: 'vitals.respiratory' },
  { key: 'weight_kg', label: 'vitals.weight' },
  { key: 'height_cm', label: 'vitals.height' },
  { key: 'blood_sugar_mg_dl', label: 'vitals.sugar' },
  { key: 'pain_score', label: 'vitals.pain' },
];

/** Record a set of vitals; `save` is the API call for OPD or ward. */
export function VitalsSheet({
  visible,
  onClose,
  save,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  save: (data: VitalsInput) => Promise<unknown>;
  onSaved: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const [values, setValues] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const data: Record<string, number | string> = {};
    for (const f of FIELDS) {
      const n = numberOrUndefined(values[f.key] ?? '');
      if (n !== undefined) {
        if (Number.isNaN(n)) return setError(t('error.invalid_input'));
        data[f.key] = n;
      }
    }
    if (Object.keys(data).length === 0) return setError(t('vitals.atLeastOne'));
    if (note.trim()) data.note = note.trim();
    setBusy(true);
    setError(null);
    try {
      await save(data as VitalsInput);
      setValues({});
      setNote('');
      onSaved();
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('vitals.record')}>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {FIELDS.map((f) => (
          <View key={f.key} style={{ width: '46%', flexGrow: 1 }}>
            <TextField
              label={t(f.label)}
              value={values[f.key] ?? ''}
              onChangeText={(v) => setValues((x) => ({ ...x, [f.key]: v }))}
              keyboardType="decimal-pad"
              maxLength={6}
            />
          </View>
        ))}
      </View>
      <TextField label={t('vitals.note')} value={note} onChangeText={setNote} maxLength={300} />
      <Button label={t('hms.save')} onPress={submit} loading={busy} />
    </Sheet>
  );
}

/** One line per reading: "BP 140/90 · Pulse 88 · SpO₂ 98% …". */
export function vitalsSummary(v: Vitals, t: ReturnType<typeof useT>): string {
  const parts: string[] = [];
  if (v.bp_systolic && v.bp_diastolic) parts.push(`BP ${v.bp_systolic}/${v.bp_diastolic}`);
  if (v.pulse) parts.push(`P ${v.pulse}`);
  if (v.temperature_c) parts.push(`T ${v.temperature_c}°C`);
  if (v.spo2) parts.push(`SpO₂ ${v.spo2}%`);
  if (v.respiratory_rate) parts.push(`RR ${v.respiratory_rate}`);
  if (v.weight_kg) parts.push(`${v.weight_kg} kg`);
  if (v.height_cm) parts.push(`${v.height_cm} cm`);
  const b = bmi(v.weight_kg, v.height_cm);
  if (b) parts.push(t('vitals.bmi', { bmi: b }));
  if (v.blood_sugar_mg_dl) parts.push(`Sugar ${v.blood_sugar_mg_dl}`);
  if (v.pain_score != null) parts.push(`Pain ${v.pain_score}/10`);
  return parts.join(' · ');
}

export function VitalsLine({ v }: { v: Vitals }) {
  const t = useT();
  return (
    <View>
      <AppText>{vitalsSummary(v, t)}</AppText>
      <AppText variant="caption" color="textMuted">
        {fmtDateTime(v.recorded_at)}
        {v.note ? ` · ${v.note}` : ''}
      </AppText>
    </View>
  );
}
