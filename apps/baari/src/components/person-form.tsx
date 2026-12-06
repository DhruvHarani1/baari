import { useState } from 'react';
import { Banner, Button, ChipGroup, TextField } from '@baari/ui';
import type { MessageKey } from '@baari/i18n';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

const RELATIONS = ['parent', 'child', 'spouse', 'sibling', 'other'] as const;
type Relation = (typeof RELATIONS)[number];

/** Add a family member the caller can book tokens for. */
export function PersonForm(props: { ownerId: string; onSaved: (personId: string) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState<Relation>('parent');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearNumber = year ? Number(year) : null;
  const yearValid =
    yearNumber === null ||
    (Number.isInteger(yearNumber) && yearNumber >= 1900 && yearNumber <= new Date().getFullYear());
  const valid = name.trim().length >= 1 && yearValid;

  async function save() {
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase
      .from('patient_people')
      .insert({
        owner_profile_id: props.ownerId,
        full_name: name.trim(),
        relation,
        year_of_birth: yearNumber,
      })
      .select('id')
      .single();
    setBusy(false);
    if (e || !data) {
      setError(errorText(e));
      return;
    }
    setName('');
    setYear('');
    props.onSaved(data.id);
  }

  return (
    <>
      <TextField label={t('family.name')} value={name} onChangeText={setName} maxLength={100} />
      <ChipGroup
        label={t('family.relation')}
        options={RELATIONS.map((r) => ({ value: r, label: t(`relation.${r}` as MessageKey) }))}
        selected={[relation]}
        onToggle={setRelation}
      />
      <TextField
        label={`${t('family.year')} (${t('common.optional')})`}
        value={year}
        onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
        error={yearValid ? null : t('error.invalid_input')}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('common.add')} onPress={save} disabled={!valid} loading={busy} />
    </>
  );
}
