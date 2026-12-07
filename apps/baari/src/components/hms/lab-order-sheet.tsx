import { useState } from 'react';
import { router } from 'expo-router';
import { AppText, Banner, Button, ChipGroup, Sheet, TextField, ToggleRow } from '@baari/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, useHms } from '@/lib/hms';
import { useLabTests } from '@/lib/hms-data';
import { useT } from '@/lib/i18n';

/** Choose tests and order them for a patient (from a consultation or the desk). */
export function LabOrderSheet({
  visible,
  onClose,
  patientId,
  encounterId,
  onOrdered,
}: {
  visible: boolean;
  onClose: () => void;
  patientId: string;
  encounterId?: string;
  onOrdered?: (orderNo: string) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { orgId, clinicId } = useHms();
  const tests = useLabTests(orgId);
  const [selected, setSelected] = useState<string[]>([]);
  const [urgent, setUrgent] = useState(false);
  const [bill, setBill] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = (tests.data ?? [])
    .filter((x) => selected.includes(x.id))
    .reduce((s, x) => s + x.price_paise, 0);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const order = await api.createLabOrder(clinicId, patientId, selected, {
        encounterId,
        urgent,
        notes,
        bill,
      });
      setSelected([]);
      setNotes('');
      onClose();
      if (onOrdered) onOrdered(order.order_no);
      else router.replace(`/lab/${order.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('opd.orderLab')}>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {tests.data?.length === 0 ? <Banner tone="info">{t('lab.noTests')}</Banner> : null}
      <ChipGroup
        label={t('lab.chooseTests')}
        options={(tests.data ?? []).map((x) => ({
          value: x.id,
          label: `${x.name} · ${inr(x.price_paise)}`,
        }))}
        selected={selected}
        onToggle={(id) =>
          setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
        }
      />
      <ToggleRow label={t('lab.urgent')} value={urgent} onChange={setUrgent} />
      <ToggleRow label={t('lab.billNow')} value={bill} onChange={setBill} />
      <TextField label={t('lab.notes')} value={notes} onChangeText={setNotes} maxLength={300} />
      {selected.length ? (
        <AppText variant="heading">{`${t('bills.total')}: ${inr(total)}`}</AppText>
      ) : null}
      <Button
        label={t('lab.order')}
        onPress={submit}
        loading={busy}
        disabled={selected.length === 0}
      />
    </Sheet>
  );
}
