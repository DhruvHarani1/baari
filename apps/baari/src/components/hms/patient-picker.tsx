import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Patient } from '@baari/api';
import { AppText, Button, ListRow, Sheet, TextField, spacing } from '@baari/ui';
import { api } from '@/lib/backend';
import { useAgeSex, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';
import { PatientForm } from './patient-form';

function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Search box + results; can register a new patient on the spot. */
export function PatientSearch({
  onPick,
  allowRegister = true,
  autoFocus,
}: {
  onPick: (p: Patient) => void;
  allowRegister?: boolean;
  autoFocus?: boolean;
}) {
  const t = useT();
  const ageSex = useAgeSex();
  const { orgId, can } = useHms();
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [registering, setRegistering] = useState(false);
  const results = useQuery({
    queryKey: ['patients-search', orgId, query],
    enabled: !!orgId,
    queryFn: () => api.searchPatients(orgId, query, 20),
  });

  return (
    <View style={{ gap: spacing.sm }}>
      <TextField
        label={t('hms.search')}
        placeholder={t('patients.searchPlaceholder')}
        value={q}
        onChangeText={setQ}
        autoFocus={autoFocus}
        autoCorrect={false}
      />
      {allowRegister && can('patients.write') ? (
        <Button
          variant="secondary"
          label={t('patients.chooseNew')}
          onPress={() => setRegistering(true)}
        />
      ) : null}
      {results.data?.length === 0 ? (
        <AppText color="textMuted">{t('patients.empty')}</AppText>
      ) : null}
      {(results.data ?? []).map((p) => (
        <ListRow
          key={p.id}
          title={p.full_name}
          subtitle={[p.uhid, ageSex(p), p.phone].filter(Boolean).join(' · ')}
          onPress={() => onPick(p)}
        />
      ))}
      <Sheet visible={registering} onClose={() => setRegistering(false)} title={t('patients.new')}>
        <PatientForm
          initialName={/\d/.test(q) ? '' : q}
          onSaved={(p) => {
            setRegistering(false);
            onPick(p);
          }}
        />
      </Sheet>
    </View>
  );
}

/** A sheet that asks for a patient. */
export function PatientPickerSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (p: Patient) => void;
}) {
  const t = useT();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('patients.choose')}>
      <PatientSearch autoFocus onPick={onPick} />
    </Sheet>
  );
}
