import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MEDICINE_FORMS, type Medicine, type MedicineForm } from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  Banner,
  Button,
  Card,
  ChipGroup,
  maxDeskWidth,
  Screen,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { paiseToInput, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Add or edit a medicine in the pharmacy list (?id= to edit). */
export default function EditMedicine() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useQuery({
    queryKey: ['medicine', id],
    enabled: !!id,
    queryFn: () => api.getMedicineDetail(id!),
  });
  if (id && existing.isLoading) return <Loading />;
  return <MedicineEditor key={id ?? 'new'} medicine={existing.data} />;
}

function MedicineEditor({ medicine }: { medicine?: Medicine }) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { orgId } = useHms();
  const [f, setF] = useState(() => ({
    name: medicine?.name ?? '',
    generic_name: medicine?.generic_name ?? '',
    form: (medicine?.form ?? 'tablet') as MedicineForm,
    strength: medicine?.strength ?? '',
    manufacturer: medicine?.manufacturer ?? '',
    hsn: medicine?.hsn ?? '',
    tax_rate: String(medicine?.tax_rate ?? 12),
    mrp: paiseToInput(medicine?.mrp_paise),
    reorder_level: String(medicine?.reorder_level ?? 10),
    is_active: medicine?.is_active ?? true,
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const save = async () => {
    if (!f.name.trim()) return setError(t('error.invalid_input'));
    setBusy(true);
    setError(null);
    try {
      const m = await api.saveMedicine(orgId, {
        id: medicine?.id,
        name: f.name.trim(),
        generic_name: f.generic_name.trim() || null,
        form: f.form,
        strength: f.strength.trim() || null,
        manufacturer: f.manufacturer.trim() || null,
        hsn: f.hsn.trim() || null,
        tax_rate: Number(f.tax_rate) || 0,
        mrp_paise: parseRupees(f.mrp) ?? null,
        reorder_level: Math.max(0, Math.round(Number(f.reorder_level) || 0)),
        is_active: f.is_active,
      });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['medicine', m.id] });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-overview'] });
      router.replace(`/pharmacy/medicine/${m.id}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen
        options={{ title: t(medicine ? 'pharmacy.editMedicine' : 'pharmacy.newMedicine') }}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Card>
        <TextField
          label={t('pharmacy.name')}
          value={f.name}
          onChangeText={(name) => set({ name })}
          maxLength={120}
        />
        <TextField
          label={t('pharmacy.generic')}
          value={f.generic_name}
          onChangeText={(generic_name) => set({ generic_name })}
          maxLength={200}
        />
        <ChipGroup
          options={MEDICINE_FORMS.map((v) => ({
            value: v,
            label: t(`pharmacy.form.${v}` as MessageKey),
          }))}
          selected={[f.form]}
          onToggle={(form) => set({ form })}
        />
        <TextField
          label={t('pharmacy.strength')}
          value={f.strength}
          onChangeText={(strength) => set({ strength })}
          maxLength={60}
        />
        <TextField
          label={t('pharmacy.manufacturer')}
          value={f.manufacturer}
          onChangeText={(manufacturer) => set({ manufacturer })}
          maxLength={120}
        />
        <TextField
          label={t('pharmacy.hsn')}
          value={f.hsn}
          onChangeText={(hsn) => set({ hsn })}
          maxLength={12}
        />
        <TextField
          label={t('pharmacy.gst')}
          value={f.tax_rate}
          onChangeText={(tax_rate) => set({ tax_rate })}
          keyboardType="decimal-pad"
          maxLength={5}
        />
        <TextField
          label={t('pharmacy.mrp')}
          value={f.mrp}
          onChangeText={(mrp) => set({ mrp })}
          keyboardType="decimal-pad"
          maxLength={10}
        />
        <TextField
          label={t('pharmacy.reorder')}
          value={f.reorder_level}
          onChangeText={(reorder_level) => set({ reorder_level })}
          keyboardType="number-pad"
          maxLength={6}
        />
        {medicine ? (
          <ToggleRow
            label={t('setup.active')}
            value={f.is_active}
            onChange={(is_active) => set({ is_active })}
          />
        ) : null}
      </Card>
      <Button label={t('hms.save')} onPress={save} loading={busy} />
    </Screen>
  );
}
