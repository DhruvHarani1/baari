import { useState } from 'react';
import { router } from 'expo-router';
import type { SnapshotToken } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Sheet } from '@baari/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

type Action = {
  key: MessageKey;
  run: (id: string) => Promise<unknown>;
  variant?: 'primary' | 'secondary';
};

function actionsFor(status: SnapshotToken['status']): Action[] {
  switch (status) {
    case 'booked':
      return [
        { key: 'clinic.token.markArrived', run: api.markArrived, variant: 'primary' },
        { key: 'clinic.token.prioritize', run: api.prioritizeToken },
        { key: 'clinic.token.skip', run: api.skipToken },
        { key: 'clinic.token.cancel', run: api.cancelToken },
      ];
    case 'arrived':
      return [
        { key: 'clinic.token.prioritize', run: api.prioritizeToken },
        { key: 'clinic.token.skip', run: api.skipToken },
        { key: 'clinic.token.cancel', run: api.cancelToken },
      ];
    case 'called':
      return [{ key: 'clinic.token.skip', run: api.skipToken }];
    case 'skipped':
    case 'no_show':
      return [{ key: 'clinic.token.recall', run: api.recallToken, variant: 'primary' }];
    default:
      return [];
  }
}

export function TokenActionsSheet({
  token,
  onClose,
  onAction,
}: {
  token: SnapshotToken | null;
  onClose: () => void;
  onAction: (run: () => Promise<unknown>) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { can, clinicId } = useHms();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!token) return null;
  // Open (or continue) the consultation for this token: finds or registers the patient first.
  const consult = async () => {
    setBusy(true);
    setError(null);
    try {
      const patient = await api.patientForToken(token.id);
      const encounter = await api.startEncounter(clinicId, patient.id, { tokenId: token.id });
      onClose();
      router.push(`/opd/${encounter.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet visible onClose={onClose} title={`#${token.token_no} · ${token.name ?? ''}`}>
      {token.phone ? <AppText color="textMuted">{token.phone}</AppText> : null}
      <AppText color="textMuted">{t(`status.${token.status}`)}</AppText>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {can('vitals.write') && token.status !== 'cancelled' ? (
        <Button label={`🩺 ${t('opd.fromQueue')}`} onPress={consult} loading={busy} />
      ) : null}
      {actionsFor(token.status).map((a) => (
        <Button
          key={a.key}
          label={t(a.key)}
          variant={a.variant ?? 'secondary'}
          onPress={() => {
            onAction(() => a.run(token.id));
            onClose();
          }}
        />
      ))}
      <Button label={t('common.close')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
