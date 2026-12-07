import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  SERVICE_CATEGORIES,
  WARD_TYPES,
  type BedBoardWard,
  type Service,
  type ServiceCategory,
  type WardType,
} from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  colors,
  ListRow,
  maxDeskWidth,
  radius,
  Screen,
  Sheet,
  spacing,
  TextField,
  ToggleRow,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { LinkButton, Row, Tabs } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, paiseToInput, useHms } from '@/lib/hms';
import { useServices } from '@/lib/hms-data';
import { useT } from '@/lib/i18n';

type Tab = 'services' | 'wards' | 'more';
type Bed = BedBoardWard['beds'][number];

/** Owner/admin setup: price list, wards and beds, starter data, links to catalogues and staff. */
export default function Setup() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { orgId, clinicId, can } = useHms();
  const [tab, setTab] = useState<Tab>('services');
  const [service, setService] = useState<Service | 'new' | null>(null);
  const [ward, setWard] = useState<BedBoardWard | 'new' | null>(null);
  const [bed, setBed] = useState<{ ward: BedBoardWard; bed: Bed } | null>(null);
  const [filter, setFilter] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const services = useServices(orgId, true);
  const board = useQuery({
    queryKey: ['bed-board', clinicId],
    enabled: !!clinicId && tab === 'wards',
    queryFn: () => api.getBedBoard(clinicId),
  });

  if (!can('setup')) return <Banner tone="warning">{t('error.not_allowed')}</Banner>;

  const loadStarter = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.loadHospitalStarter(clinicId);
      setNotice(t('setup.samplesLoaded'));
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const shown = (services.data ?? []).filter((s) =>
    s.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('setup.title') }} />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Tabs
        tabs={[
          { value: 'services', label: t('setup.priceList') },
          { value: 'wards', label: t('setup.wards') },
          { value: 'more', label: t('hms.modules') },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'services' ? (
        <>
          <Row>
            <Button label={t('setup.addService')} onPress={() => setService('new')} />
          </Row>
          <TextField label={t('hms.search')} value={filter} onChangeText={setFilter} />
          {services.isLoading ? <Loading /> : null}
          {services.data?.length === 0 ? <StarterCard busy={busy} onLoad={loadStarter} /> : null}
          {shown.map((s) => (
            <ListRow
              key={s.id}
              title={`${s.name}${s.is_active ? '' : ` · ${t('setup.inactive')}`}`}
              subtitle={`${t(`bills.category.${s.category}` as MessageKey)} · ${inr(s.price_paise)}${Number(s.tax_rate) ? ` + GST ${Number(s.tax_rate)}%` : ''}`}
              onPress={() => setService(s)}
            />
          ))}
        </>
      ) : null}

      {tab === 'wards' ? (
        <>
          <Row>
            <Button label={t('setup.addWard')} onPress={() => setWard('new')} />
          </Row>
          {board.isLoading ? <Loading /> : null}
          {board.data?.length === 0 ? <StarterCard busy={busy} onLoad={loadStarter} /> : null}
          {(board.data ?? []).map((w) => (
            <Card key={w.id}>
              <Row>
                <View style={{ flex: 1 }}>
                  <AppText variant="heading">
                    {`${w.name}${w.is_active ? '' : ` · ${t('setup.inactive')}`}`}
                  </AppText>
                  <AppText color="textMuted">
                    {[
                      t(`setup.wardType.${w.type}` as MessageKey),
                      w.floor,
                      `${inr(w.daily_rate_paise)}/day`,
                      t('setup.beds', { count: w.beds.length }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                </View>
                <LinkButton label={t('hms.edit')} onPress={() => setWard(w)} />
              </Row>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {w.beds.map((b) => (
                  <Pressable
                    key={b.id}
                    accessibilityRole="button"
                    onPress={() => setBed({ ward: w, bed: b })}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.sm,
                      borderWidth: 1,
                      borderColor: colors.border,
                      opacity: b.is_active ? 1 : 0.4,
                    }}
                  >
                    <AppText variant="caption">{b.label}</AppText>
                  </Pressable>
                ))}
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {tab === 'more' ? (
        <>
          <StarterCard busy={busy} onLoad={loadStarter} />
          <ListRow title={t('lab.tests')} onPress={() => router.push('/lab/tests')} />
          <ListRow
            title={t('ot.theatres')}
            subtitle={t('ot.addTheatre')}
            onPress={() => router.push('/ot')}
          />
          <ListRow title={t('roster.title')} onPress={() => router.push('/roster')} />
          <ListRow
            title={t('audit.title')}
            subtitle={t('audit.hint')}
            onPress={() => router.push('/audit')}
          />
          <ListRow title={t('pharmacy.medicines')} onPress={() => router.push('/pharmacy')} />
          <ListRow
            title={t('setup.staff')}
            subtitle={t('setup.staffHint')}
            onPress={() => router.push('/settings')}
          />
        </>
      ) : null}

      <Sheet
        visible={!!service}
        onClose={() => setService(null)}
        title={t(service === 'new' ? 'setup.addService' : 'hms.edit')}
      >
        {service ? (
          <ServiceForm
            key={service === 'new' ? 'new' : service.id}
            service={service === 'new' ? undefined : service}
            onDone={() => setService(null)}
          />
        ) : null}
      </Sheet>
      <Sheet
        visible={!!ward}
        onClose={() => setWard(null)}
        title={t(ward === 'new' ? 'setup.addWard' : 'hms.edit')}
      >
        {ward ? (
          <WardForm
            key={ward === 'new' ? 'new' : ward.id}
            ward={ward === 'new' ? undefined : ward}
            onDone={() => setWard(null)}
          />
        ) : null}
      </Sheet>
      <Sheet
        visible={!!bed}
        onClose={() => setBed(null)}
        title={bed ? t('ipd.bed', { label: bed.bed.label }) : ''}
      >
        {bed ? (
          <BedForm key={bed.bed.id} ward={bed.ward} bed={bed.bed} onDone={() => setBed(null)} />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function StarterCard({ busy, onLoad }: { busy: boolean; onLoad: () => void }) {
  const t = useT();
  return (
    <Card>
      <AppText variant="heading">{t('setup.loadSamples')}</AppText>
      <AppText color="textMuted">{t('setup.samplesHint')}</AppText>
      <Button variant="secondary" label={t('setup.loadSamples')} loading={busy} onPress={onLoad} />
    </Card>
  );
}

function useSave() {
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (fn: () => Promise<unknown>, keys: string[], onDone: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      for (const k of keys) void queryClient.invalidateQueries({ queryKey: [k] });
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, setError, busy, save };
}

function ServiceForm({ service, onDone }: { service?: Service; onDone: () => void }) {
  const t = useT();
  const { orgId } = useHms();
  const { error, setError, busy, save } = useSave();
  const [f, setF] = useState(() => ({
    name: service?.name ?? '',
    category: (service?.category ?? 'consultation') as ServiceCategory,
    price: paiseToInput(service?.price_paise),
    tax_rate: String(Number(service?.tax_rate ?? 0)),
    is_active: service?.is_active ?? true,
  }));
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <TextField
        label={t('setup.serviceName')}
        value={f.name}
        onChangeText={(name) => setF((x) => ({ ...x, name }))}
        maxLength={120}
      />
      <ChipGroup
        label={t('setup.category')}
        options={SERVICE_CATEGORIES.map((c) => ({
          value: c,
          label: t(`bills.category.${c}` as MessageKey),
        }))}
        selected={[f.category]}
        onToggle={(category) => setF((x) => ({ ...x, category }))}
      />
      <Row>
        <View style={{ width: 150 }}>
          <TextField
            label={t('setup.price')}
            value={f.price}
            onChangeText={(price) => setF((x) => ({ ...x, price }))}
            keyboardType="decimal-pad"
            maxLength={10}
          />
        </View>
        <View style={{ width: 110 }}>
          <TextField
            label={t('setup.taxRate')}
            value={f.tax_rate}
            onChangeText={(tax_rate) => setF((x) => ({ ...x, tax_rate }))}
            keyboardType="decimal-pad"
            maxLength={5}
          />
        </View>
      </Row>
      <ToggleRow
        label={t('setup.active')}
        value={f.is_active}
        onChange={(is_active) => setF((x) => ({ ...x, is_active }))}
      />
      <Button
        label={t('hms.save')}
        loading={busy}
        onPress={() => {
          const price = parseRupees(f.price || '0');
          if (!f.name.trim() || price == null) return setError(t('error.invalid_input'));
          void save(
            () =>
              api.saveService(orgId, {
                id: service?.id,
                name: f.name.trim(),
                category: f.category,
                price_paise: price,
                tax_rate: Number(f.tax_rate) || 0,
                is_active: f.is_active,
              }),
            ['services'],
            onDone,
          );
        }}
      />
    </>
  );
}

function WardForm({ ward, onDone }: { ward?: BedBoardWard; onDone: () => void }) {
  const t = useT();
  const { clinicId } = useHms();
  const { error, setError, busy, save } = useSave();
  const [f, setF] = useState(() => ({
    name: ward?.name ?? '',
    type: (ward?.type ?? 'general') as WardType,
    floor: ward?.floor ?? '',
    rate: paiseToInput(ward?.daily_rate_paise),
    add_beds: ward ? '' : '6',
    bed_prefix: ward ? '' : '',
    is_active: ward?.is_active ?? true,
  }));
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <TextField
        label={t('setup.wardName')}
        value={f.name}
        onChangeText={(name) => setF((x) => ({ ...x, name }))}
        maxLength={80}
      />
      <ChipGroup
        label={t('setup.wardType')}
        options={WARD_TYPES.map((w) => ({
          value: w,
          label: t(`setup.wardType.${w}` as MessageKey),
        }))}
        selected={[f.type]}
        onToggle={(type) => setF((x) => ({ ...x, type }))}
      />
      <Row>
        <View style={{ width: 120 }}>
          <TextField
            label={t('setup.floor')}
            value={f.floor}
            onChangeText={(floor) => setF((x) => ({ ...x, floor }))}
            maxLength={30}
          />
        </View>
        <View style={{ width: 180 }}>
          <TextField
            label={t('setup.dailyRate')}
            value={f.rate}
            onChangeText={(rate) => setF((x) => ({ ...x, rate }))}
            keyboardType="decimal-pad"
            maxLength={10}
          />
        </View>
      </Row>
      <Row>
        <View style={{ width: 150 }}>
          <TextField
            label={t('setup.addBeds')}
            value={f.add_beds}
            onChangeText={(add_beds) => setF((x) => ({ ...x, add_beds }))}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
        <View style={{ width: 180 }}>
          <TextField
            label={t('setup.bedPrefix')}
            value={f.bed_prefix}
            onChangeText={(bed_prefix) => setF((x) => ({ ...x, bed_prefix }))}
            maxLength={6}
          />
        </View>
      </Row>
      {ward ? (
        <ToggleRow
          label={t('setup.active')}
          value={f.is_active}
          onChange={(is_active) => setF((x) => ({ ...x, is_active }))}
        />
      ) : null}
      <Button
        label={t('hms.save')}
        loading={busy}
        onPress={() => {
          const rate = parseRupees(f.rate || '0');
          const beds = f.add_beds ? Math.round(Number(f.add_beds)) : 0;
          if (!f.name.trim() || rate == null || !(beds >= 0 && beds <= 200)) {
            return setError(t('error.invalid_input'));
          }
          void save(
            () =>
              api.saveWard(clinicId, {
                id: ward?.id,
                name: f.name.trim(),
                type: f.type,
                floor: f.floor.trim() || undefined,
                daily_rate_paise: rate,
                is_active: f.is_active,
                add_beds: beds || undefined,
                bed_prefix: f.bed_prefix.trim() || undefined,
              }),
            ['bed-board'],
            onDone,
          );
        }}
      />
    </>
  );
}

function BedForm({ ward, bed, onDone }: { ward: BedBoardWard; bed: Bed; onDone: () => void }) {
  const t = useT();
  const { error, setError, busy, save } = useSave();
  const [label, setLabel] = useState(bed.label);
  const [rate, setRate] = useState(paiseToInput(bed.daily_rate_paise));
  const [active, setActive] = useState(bed.is_active);
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <AppText color="textMuted">{ward.name}</AppText>
      <TextField
        label={t('ipd.bed', { label: '' }).trim()}
        value={label}
        onChangeText={setLabel}
        maxLength={20}
      />
      <TextField
        label={t('setup.dailyRate')}
        hint={`${t('hms.optional')} · ${inr(ward.daily_rate_paise)}`}
        value={rate}
        onChangeText={setRate}
        keyboardType="decimal-pad"
        maxLength={10}
      />
      <ToggleRow label={t('setup.active')} value={active} onChange={setActive} />
      <Button
        label={t('hms.save')}
        loading={busy}
        onPress={() => {
          const r = rate.trim() ? parseRupees(rate) : undefined;
          if (!label.trim() || r === null) return setError(t('error.invalid_input'));
          void save(
            () =>
              api.saveBed(ward.id, {
                id: bed.id,
                label: label.trim(),
                daily_rate_paise: r,
                is_active: active,
              }),
            ['bed-board'],
            onDone,
          );
        }}
      />
    </>
  );
}
