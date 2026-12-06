import type { SnapshotToken } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { AppText, Button, Sheet } from '@baari/ui';
import { api } from '@/lib/backend';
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
  if (!token) return null;
  return (
    <Sheet visible onClose={onClose} title={`#${token.token_no} · ${token.name ?? ''}`}>
      {token.phone ? <AppText color="textMuted">{token.phone}</AppText> : null}
      <AppText color="textMuted">{t(`status.${token.status}`)}</AppText>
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
