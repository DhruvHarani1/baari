import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { normalizeIndianMobile } from '@baari/core';
import { AppText, Banner, Button, Sheet, TextField, ToggleRow, spacing } from '@baari/ui';
import { QrCode } from '@/components/qr-code';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { SMS_ENABLED } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { trackingLink } from '@/lib/links';

/**
 * Add a walk-in in a few seconds: name, optional phone (gets the tracking link by SMS once
 * messaging is set up), priority. Without a phone, the sheet shows a QR the patient scans to track.
 */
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
  const [created, setCreated] = useState<{ tokenNo: number; code: string } | null>(null);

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
      if (e164) onCreated(r.token_no);
      else setCreated({ tokenNo: r.token_no, code: r.public_code });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const done = () => {
      setCreated(null);
      onCreated(created.tokenNo);
    };
    return (
      <Sheet
        visible={visible}
        onClose={done}
        title={t('clinic.queue.walkinTrackTitle', { token: created.tokenNo })}
      >
        <View style={styles.qr}>
          <QrCode value={trackingLink(created.code)} size={220} />
        </View>
        <AppText color="textMuted" align="center">
          {t('clinic.queue.walkinTrackHint')}
        </AppText>
        <Button label={t('common.done')} onPress={done} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('clinic.queue.walkinTitle')}>
      <TextField
        label={t('clinic.queue.walkinName')}
        value={name}
        onChangeText={setName}
        maxLength={100}
        autoFocus
      />
      {SMS_ENABLED ? (
        <TextField
          label={t('clinic.queue.walkinPhone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          maxLength={16}
          onSubmitEditing={submit}
        />
      ) : null}
      <ToggleRow label={t('clinic.queue.priority')} value={priority} onChange={setPriority} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button label={t('clinic.queue.createToken')} onPress={submit} loading={busy} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  qr: { alignItems: 'center', paddingVertical: spacing.md },
});
