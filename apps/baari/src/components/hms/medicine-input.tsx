import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Medicine } from '@baari/api';
import { ListRow, TextField } from '@baari/ui';
import { api } from '@/lib/backend';
import { useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Medicine name with suggestions from the pharmacy list (free text is allowed too). */
export function MedicineInput({
  label,
  value,
  onChange,
  onPick,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  onPick: (m: Medicine) => void;
  autoFocus?: boolean;
}) {
  const t = useT();
  const { orgId } = useHms();
  const [focused, setFocused] = useState(false);
  const [q, setQ] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setQ(value), 200);
    return () => clearTimeout(id);
  }, [value]);
  const results = useQuery({
    queryKey: ['medicine-search', orgId, q],
    enabled: !!orgId && q.trim().length >= 2,
    queryFn: () => api.searchMedicines(orgId, q.trim(), 8),
    retry: false,
  });
  const show = focused && q.trim().length >= 2 && (results.data?.length ?? 0) > 0;
  return (
    <View>
      <TextField
        label={label}
        placeholder={t('opd.medicineSearch')}
        value={value}
        onChangeText={(v) => {
          setFocused(true);
          onChange(v);
        }}
        autoFocus={autoFocus}
        autoCorrect={false}
        maxLength={200}
      />
      {show
        ? results.data!.map((m) => (
            <ListRow
              key={m.id}
              title={[m.name, m.strength].filter(Boolean).join(' ')}
              subtitle={[
                m.generic_name,
                m.stock > 0 ? t('opd.inStock', { count: m.stock }) : t('opd.outOfStock'),
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => {
                setFocused(false);
                onPick(m);
              }}
            />
          ))
        : null}
    </View>
  );
}
