import { useState } from 'react';
import { normalizeIndianMobile } from '@baari/core';
import { Banner, Button, Sheet, TextField, ToggleRow } from '@baari/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

/** Add a walk-in in a few seconds: name, optional phone (gets the tracking link), priority. */
export function WalkinSheet({
  sessionId,
  visible,
  onClose,
  onCreated,
}: {
  sessionId: string;
  visible: boolean;
  onClose: () => void;
  onCreated: (tokenNo: number) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [priority, setPriority] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return setError(t('clinic.field.required'));
    const e164 = phone ? normalizeIndianMobile(phone) : undefined;
    if (phone && !e164) return setError(t('auth.phone.invalid'));
    setBusy(true);
    setError(null);
    try {
      const r = await api.addWalkin(sessionId, name.trim(), { phone: e164 ?? undefined, priority });
      setName('');
      setPhone('');
      setPriority(false);
      onCreated(r.token_no);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('clinic.queue.walkinTitle')}>
      <TextField
        label={t('clinic.queue.walkinName')}
        value={name}
        onChangeText={setName}
        maxLength={100}
        autoFocus
      />
      <TextField
        label={t('clinic.queue.walkinPhone')}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={16}
        onSubmitEditing={submit}
      />
      <ToggleRow label={t('clinic.queue.priority')} value={priority} onChange={setPriority} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('clinic.queue.createToken')} onPress={submit} loading={busy} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
