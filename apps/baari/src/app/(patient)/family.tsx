import { useState } from 'react';
import { Stack } from 'expo-router';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, ListRow, Screen, SectionTitle } from '@baari/ui';
import { PersonForm } from '@/components/person-form';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';

/** People this account books tokens for (self + family). Removing keeps past visits intact. */
export default function Family() {
  const t = useT();
  const errorText = useErrorText();
  const { me, refreshMe } = useAuth();
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;
  const others = me.people.filter((p) => p.relation !== 'self');

  async function remove(id: string) {
    setError(null);
    const { error: e } = await supabase
      .from('patient_people')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (e) setError(errorText(e));
    await refreshMe();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('family.title') }} />
      {others.length === 0 ? <AppText color="textMuted">{t('family.empty')}</AppText> : null}
      {others.map((p) => (
        <ListRow
          key={p.id}
          title={p.full_name}
          subtitle={[t(`relation.${p.relation}` as MessageKey), p.year_of_birth]
            .filter(Boolean)
            .join(' · ')}
          right={
            <Button
              label={t('settings.remove')}
              variant="ghost"
              onPress={() => void remove(p.id)}
            />
          }
        />
      ))}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <SectionTitle>{t('book.addPerson')}</SectionTitle>
      <PersonForm ownerId={me.profile.id} onSaved={() => void refreshMe()} />
    </Screen>
  );
}
