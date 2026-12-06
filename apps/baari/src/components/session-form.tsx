import { useState } from 'react';
import { isValidTime, timeToMinutes } from '@baari/core';
import { Banner, Button, ChipGroup, TextField, ToggleRow } from '@baari/ui';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** Add OPD timings for a doctor: one row per selected weekday. */
export function SessionForm({ doctorId, onSaved }: { doctorId: string; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [name, setName] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('13:00');
  const [maxTokens, setMaxTokens] = useState('50');
  const [remote, setRemote] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preset = (n: string, s: string, e: string) => {
    setName(n);
    setStart(s);
    setEnd(e);
  };

  const save = async () => {
    if (days.length === 0) return setError(t('session.pickDay'));
    if (!isValidTime(start) || !isValidTime(end) || timeToMinutes(end) <= timeToMinutes(start)) {
      return setError(t('session.invalidTime'));
    }
    setBusy(true);
    setError(null);
    try {
      const max = Math.min(500, Math.max(1, Number(maxTokens) || 50));
      const { error: e } = await supabase.from('doctor_sessions').insert(
        days.map((weekday) => ({
          doctor_id: doctorId,
          weekday,
          name: name.trim() || 'OPD',
          start_time: start,
          end_time: end,
          max_tokens: max,
          allow_remote_booking: remote,
        })),
      );
      if (e) throw e;
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ChipGroup
        options={[
          { value: 'm', label: t('session.presetMorning') },
          { value: 'e', label: t('session.presetEvening') },
        ]}
        selected={[]}
        onToggle={(v) =>
          v === 'm'
            ? preset('Morning OPD', '09:00', '13:00')
            : preset('Evening OPD', '17:00', '21:00')
        }
      />
      <ChipGroup
        label={t('session.days')}
        options={ALL_DAYS.map((d) => ({ value: d, label: t(`weekday.${d}`) }))}
        selected={days}
        onToggle={(d) =>
          setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))
        }
      />
      <TextField
        label={t('session.name')}
        value={name}
        onChangeText={setName}
        maxLength={60}
        placeholder="OPD"
      />
      <TextField
        label={t('session.start')}
        value={start}
        onChangeText={setStart}
        maxLength={5}
        keyboardType="numbers-and-punctuation"
      />
      <TextField
        label={t('session.end')}
        value={end}
        onChangeText={setEnd}
        maxLength={5}
        keyboardType="numbers-and-punctuation"
      />
      <TextField
        label={t('session.maxTokens')}
        value={maxTokens}
        onChangeText={setMaxTokens}
        keyboardType="number-pad"
        maxLength={3}
      />
      <ToggleRow label={t('session.remote')} value={remote} onChange={setRemote} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('session.add')} onPress={save} loading={busy} />
    </>
  );
}
