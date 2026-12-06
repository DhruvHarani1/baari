import { useState } from 'react';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { newRequestId, type SessionToday } from '@baari/api';
import { formatTime12 } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ChipGroup, Sheet } from '@baari/ui';
import { PersonForm } from '@/components/person-form';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

/** Pick who the token is for, then confirm. One request id per sheet, so retries never book twice. */
export function BookSheet(props: {
  doctorName: string;
  session: SessionToday | null;
  onClose: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { me, refreshMe } = useAuth();
  const people = me?.people ?? [];
  const [personId, setPersonId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId] = useState(newRequestId);

  const chosen = personId ?? people[0]?.id ?? null;
  const session = props.session;

  async function confirm() {
    if (!session || !chosen) return;
    setBusy(true);
    setError(null);
    try {
      const token = await api.bookToken(session.session_id, chosen, requestId);
      void queryClient.invalidateQueries({ queryKey: ['my-tokens'] });
      props.onClose();
      router.push({ pathname: '/token/[id]', params: { id: token.token_id } });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={!!session} onClose={props.onClose} title={t('book.title')}>
      {session ? (
        <AppText color="textMuted">
          {props.doctorName} · {session.name} · {formatTime12(session.start_time)}–
          {formatTime12(session.end_time)}
        </AppText>
      ) : null}
      {adding && me ? (
        <PersonForm
          ownerId={me.profile.id}
          onSaved={(id) => {
            setPersonId(id);
            setAdding(false);
            void refreshMe();
          }}
        />
      ) : (
        <>
          <ChipGroup
            label={t('book.forWhom')}
            options={people.map((p) => ({
              value: p.id,
              label:
                p.relation === 'self'
                  ? `${p.full_name} (${t('relation.self')})`
                  : `${p.full_name} (${t(`relation.${p.relation}` as MessageKey)})`,
            }))}
            selected={chosen ? [chosen] : []}
            onToggle={setPersonId}
          />
          <Button label={t('book.addPerson')} variant="ghost" onPress={() => setAdding(true)} />
          <AppText variant="caption" color="textMuted">
            {t('book.note')}
          </AppText>
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button label={t('book.confirm')} onPress={confirm} disabled={!chosen} loading={busy} />
        </>
      )}
    </Sheet>
  );
}
