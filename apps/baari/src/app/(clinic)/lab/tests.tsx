import { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import type { LabParameter, LabTest } from '@baari/api';
import { parseRupees } from '@baari/core';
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
import { LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, numberOrUndefined, paiseToInput, useHms } from '@/lib/hms';
import { useLabTests } from '@/lib/hms-data';
import { useT } from '@/lib/i18n';

/** Lab test catalogue: name, price, sample, turnaround and parameters with normal ranges. */
export default function LabTests() {
  const t = useT();
  const { orgId, can } = useHms();
  const tests = useLabTests(orgId, true);
  const [editing, setEditing] = useState<LabTest | 'new' | null>(null);
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('lab.tests') }} />
      {can('lab') ? <Button label={t('lab.addTest')} onPress={() => setEditing('new')} /> : null}
      {tests.isLoading ? <Loading /> : null}
      {tests.data?.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {(tests.data ?? []).map((x) => (
        <ListRow
          key={x.id}
          title={`${x.name}${x.code ? ` (${x.code})` : ''}${x.is_active ? '' : ` · ${t('setup.inactive')}`}`}
          subtitle={[
            inr(x.price_paise),
            x.sample_type,
            x.parameters.length
              ? `${x.parameters.length} ${t('lab.parameters').toLowerCase()}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={can('lab') ? () => setEditing(x) : undefined}
        />
      ))}
      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={t(editing === 'new' ? 'lab.newTest' : 'lab.editTest')}
      >
        {editing ? (
          <TestForm
            key={editing === 'new' ? 'new' : editing.id}
            test={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

interface ParamDraft {
  name: string;
  unit: string;
  low: string;
  high: string;
  ref_text: string;
}

const toDraft = (p: LabParameter): ParamDraft => ({
  name: p.name,
  unit: p.unit ?? '',
  low: p.low == null ? '' : String(p.low),
  high: p.high == null ? '' : String(p.high),
  ref_text: p.ref_text ?? '',
});

function TestForm({ test, onDone }: { test?: LabTest; onDone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { orgId } = useHms();
  const [f, setF] = useState(() => ({
    name: test?.name ?? '',
    code: test?.code ?? '',
    sample_type: test?.sample_type ?? '',
    price: paiseToInput(test?.price_paise),
    tat: test?.turnaround_hours == null ? '' : String(test.turnaround_hours),
    is_active: test?.is_active ?? true,
  }));
  const [params, setParams] = useState<ParamDraft[]>(() => (test?.parameters ?? []).map(toDraft));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setP = (i: number, patch: Partial<ParamDraft>) =>
    setParams((ps) => ps.map((p, n) => (n === i ? { ...p, ...patch } : p)));

  const save = async () => {
    const price = parseRupees(f.price || '0');
    if (!f.name.trim() || price == null) return setError(t('error.invalid_input'));
    setBusy(true);
    setError(null);
    try {
      await api.saveLabTest(orgId, {
        id: test?.id,
        name: f.name.trim(),
        code: f.code.trim() || null,
        sample_type: f.sample_type.trim() || null,
        price_paise: price,
        turnaround_hours: numberOrUndefined(f.tat) ?? null,
        is_active: f.is_active,
        parameters: params
          .filter((p) => p.name.trim())
          .map((p) => ({
            name: p.name.trim(),
            unit: p.unit.trim() || null,
            low: numberOrUndefined(p.low) ?? null,
            high: numberOrUndefined(p.high) ?? null,
            ref_text: p.ref_text.trim() || null,
          })),
      });
      void queryClient.invalidateQueries({ queryKey: ['lab-tests'] });
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <TextField
        label={t('lab.testName')}
        value={f.name}
        onChangeText={(name) => setF((x) => ({ ...x, name }))}
        maxLength={120}
      />
      <Row>
        <View style={{ width: 120 }}>
          <TextField
            label={t('lab.code')}
            value={f.code}
            onChangeText={(code) => setF((x) => ({ ...x, code }))}
            maxLength={20}
          />
        </View>
        <View style={{ flex: 1, minWidth: 160 }}>
          <TextField
            label={t('lab.sample')}
            value={f.sample_type}
            onChangeText={(sample_type) => setF((x) => ({ ...x, sample_type }))}
            maxLength={60}
          />
        </View>
      </Row>
      <Row>
        <View style={{ width: 140 }}>
          <TextField
            label={t('lab.price')}
            value={f.price}
            onChangeText={(price) => setF((x) => ({ ...x, price }))}
            keyboardType="decimal-pad"
            maxLength={10}
          />
        </View>
        <View style={{ width: 140 }}>
          <TextField
            label={t('lab.tat')}
            value={f.tat}
            onChangeText={(tat) => setF((x) => ({ ...x, tat }))}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
      </Row>
      {test ? (
        <ToggleRow
          label={t('setup.active')}
          value={f.is_active}
          onChange={(is_active) => setF((x) => ({ ...x, is_active }))}
        />
      ) : null}
      <AppText variant="heading">{t('lab.parameters')}</AppText>
      {params.map((p, i) => (
        <View key={i} style={{ gap: 4, borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 8 }}>
          <Row>
            <View style={{ flex: 1, minWidth: 160 }}>
              <TextField
                label={t('lab.paramName')}
                value={p.name}
                onChangeText={(name) => setP(i, { name })}
                maxLength={80}
              />
            </View>
            <View style={{ width: 100 }}>
              <TextField
                label={t('lab.unit')}
                value={p.unit}
                onChangeText={(unit) => setP(i, { unit })}
                maxLength={20}
              />
            </View>
            <LinkButton
              label={t('hms.remove')}
              onPress={() => setParams((ps) => ps.filter((_, n) => n !== i))}
            />
          </Row>
          <Row>
            <View style={{ width: 110 }}>
              <TextField
                label={t('lab.low')}
                value={p.low}
                onChangeText={(low) => setP(i, { low })}
                keyboardType="decimal-pad"
                maxLength={10}
              />
            </View>
            <View style={{ width: 110 }}>
              <TextField
                label={t('lab.high')}
                value={p.high}
                onChangeText={(high) => setP(i, { high })}
                keyboardType="decimal-pad"
                maxLength={10}
              />
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <TextField
                label={t('lab.refText')}
                value={p.ref_text}
                onChangeText={(ref_text) => setP(i, { ref_text })}
                maxLength={80}
              />
            </View>
          </Row>
        </View>
      ))}
      <Button
        variant="secondary"
        label={t('lab.addParameter')}
        onPress={() =>
          setParams((ps) => [...ps, { name: '', unit: '', low: '', high: '', ref_text: '' }])
        }
      />
      <Button label={t('hms.save')} onPress={save} loading={busy} />
    </>
  );
}
