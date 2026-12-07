import { useState } from 'react';
import { Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Supplier } from '@baari/api';
import {
  AppText,
  Banner,
  Button,
  ListRow,
  maxDeskWidth,
  Screen,
  Sheet,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { StatusBadge } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Supplier list with purchases and dues; add or edit in a sheet. */
export default function Suppliers() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { orgId, can } = useHms();
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const list = useQuery({
    queryKey: ['suppliers', orgId],
    enabled: !!orgId,
    queryFn: () => api.listSuppliers(orgId),
  });
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('purchase.suppliers') }} />
      {can('pharmacy') ? (
        <Button label={t('purchase.addSupplier')} onPress={() => setEditing('new')} />
      ) : null}
      {list.isLoading ? <Loading /> : null}
      {list.error ? <Banner tone="danger">{errorText(list.error)}</Banner> : null}
      {list.data && !list.data.length ? (
        <AppText color="textMuted">{t('purchase.noSuppliers')}</AppText>
      ) : null}
      {(list.data ?? []).map((s) => (
        <ListRow
          key={s.id}
          title={s.name}
          subtitle={[
            s.contact_name,
            s.phone,
            s.gstin,
            t('purchase.purchased', { amount: inr(s.purchased_paise) }),
          ]
            .filter(Boolean)
            .join(' · ')}
          right={
            s.due_paise ? (
              <StatusBadge label={t('purchase.due', { amount: inr(s.due_paise) })} tone="warning" />
            ) : !s.is_active ? (
              <StatusBadge label={t('purchase.inactive')} tone="neutral" />
            ) : null
          }
          onPress={can('pharmacy') ? () => setEditing(s) : undefined}
        />
      ))}
      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={t(editing === 'new' ? 'purchase.addSupplier' : 'purchase.editSupplier')}
      >
        {editing ? (
          <SupplierForm
            key={editing === 'new' ? 'new' : editing.id}
            supplier={editing === 'new' ? undefined : editing}
            onSaved={() => {
              setEditing(null);
              void queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function SupplierForm({ supplier, onSaved }: { supplier?: Supplier; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const { orgId } = useHms();
  const [f, setF] = useState(() => ({
    name: supplier?.name ?? '',
    contact_name: supplier?.contact_name ?? '',
    phone: supplier?.phone ?? '',
    gstin: supplier?.gstin ?? '',
    drug_license_no: supplier?.drug_license_no ?? '',
    address: supplier?.address ?? '',
    is_active: supplier?.is_active ?? true,
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (k: Exclude<keyof typeof f, 'is_active'>, label: string, max: number) => (
    <TextField
      label={label}
      value={f[k]}
      onChangeText={(v) => setF((x) => ({ ...x, [k]: v }))}
      maxLength={max}
    />
  );
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {field('name', t('purchase.supplierName'), 100)}
      {field('contact_name', t('purchase.contact'), 100)}
      {field('phone', t('patients.phone'), 16)}
      {field('gstin', t('purchase.gstin'), 15)}
      {field('drug_license_no', t('purchase.drugLicense'), 60)}
      {field('address', t('purchase.address'), 300)}
      {supplier ? (
        <ToggleRow
          label={t('purchase.active')}
          value={f.is_active}
          onChange={(is_active) => setF((x) => ({ ...x, is_active }))}
        />
      ) : null}
      <Button
        label={t('hms.save')}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try {
            await api.saveSupplier(orgId, { id: supplier?.id, ...f });
            onSaved();
          } catch (e) {
            setError(errorText(e));
            setBusy(false);
          }
        }}
      />
    </>
  );
}
