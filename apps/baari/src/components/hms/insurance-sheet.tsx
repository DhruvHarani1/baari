import { useState } from 'react';
import { View } from 'react-native';
import { CLAIM_STATUSES, type Bill, type ClaimStatus } from '@baari/api';
import { parseRupees } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, Banner, Button, Card, ChipGroup, TextField } from '@baari/ui';
import { Field, LinkButton, Row } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { inr, paiseToInput } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Insurance / TPA details of a bill (read-only summary). */
export function InsuranceCard({ bill, onEdit }: { bill: Bill; onEdit?: () => void }) {
  const t = useT();
  return (
    <Card>
      <Row>
        <AppText variant="heading" style={{ flex: 1 }}>
          {t('claims.insurance')}
        </AppText>
        {onEdit ? <LinkButton label={t('hms.edit')} onPress={onEdit} /> : null}
      </Row>
      <Field label={t('claims.insurer')} value={bill.insurer} />
      <Field label={t('claims.tpa')} value={bill.tpa} />
      <Field label={t('claims.policyNo')} value={bill.policy_no} />
      <Field label={t('claims.claimNo')} value={bill.claim_no} />
      <Field
        label={t('claims.status')}
        value={bill.claim_status ? t(`claims.status.${bill.claim_status}` as MessageKey) : null}
      />
      <Field
        label={t('claims.amount')}
        value={bill.claim_amount_paise != null ? inr(bill.claim_amount_paise) : null}
      />
      <Field
        label={t('claims.approved')}
        value={bill.approved_paise != null ? inr(bill.approved_paise) : null}
      />
      <Field label={t('claims.notes')} value={bill.claim_notes} />
    </Card>
  );
}

/** Edit insurance / claim details. */
export function InsuranceForm({ bill, onSaved }: { bill: Bill; onSaved: (b: Bill) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [f, setF] = useState(() => ({
    insurer: bill.insurer ?? '',
    tpa: bill.tpa ?? '',
    policy_no: bill.policy_no ?? '',
    claim_no: bill.claim_no ?? '',
    claim_status: (bill.claim_status ?? 'pre_auth_pending') as ClaimStatus,
    amount: paiseToInput(bill.claim_amount_paise ?? (bill.insurer ? null : bill.total_paise)),
    approved: paiseToInput(bill.approved_paise),
    claim_notes: bill.claim_notes ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const save = async (remove = false) => {
    const amount = f.amount.trim() ? parseRupees(f.amount) : null;
    const approved = f.approved.trim() ? parseRupees(f.approved) : null;
    const bad = (text: string, v: number | null) => !!text.trim() && v == null;
    if (!remove && (!f.insurer.trim() || bad(f.amount, amount) || bad(f.approved, approved))) {
      return setError(t('error.invalid_input'));
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.setBillInsurance(
          bill.id,
          remove
            ? { insurer: '' }
            : {
                insurer: f.insurer.trim(),
                tpa: f.tpa.trim(),
                policy_no: f.policy_no.trim(),
                claim_no: f.claim_no.trim(),
                claim_status: f.claim_status,
                claim_amount_paise: amount,
                approved_paise: approved,
                claim_notes: f.claim_notes.trim(),
              },
        ),
      );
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
        label={t('claims.insurer')}
        value={f.insurer}
        onChangeText={(insurer) => set({ insurer })}
        maxLength={120}
      />
      <TextField
        label={t('claims.tpa')}
        value={f.tpa}
        onChangeText={(tpa) => set({ tpa })}
        maxLength={120}
      />
      <Row>
        <View style={{ flex: 1, minWidth: 150 }}>
          <TextField
            label={t('claims.policyNo')}
            value={f.policy_no}
            onChangeText={(policy_no) => set({ policy_no })}
            maxLength={60}
          />
        </View>
        <View style={{ flex: 1, minWidth: 150 }}>
          <TextField
            label={t('claims.claimNo')}
            value={f.claim_no}
            onChangeText={(claim_no) => set({ claim_no })}
            maxLength={60}
          />
        </View>
      </Row>
      <ChipGroup
        label={t('claims.status')}
        options={CLAIM_STATUSES.map((c) => ({
          value: c,
          label: t(`claims.status.${c}` as MessageKey),
        }))}
        selected={[f.claim_status]}
        onToggle={(claim_status) => set({ claim_status })}
      />
      <Row>
        <View style={{ width: 160 }}>
          <TextField
            label={t('claims.amount')}
            value={f.amount}
            onChangeText={(amount) => set({ amount })}
            keyboardType="decimal-pad"
            maxLength={12}
          />
        </View>
        <View style={{ width: 160 }}>
          <TextField
            label={t('claims.approved')}
            value={f.approved}
            onChangeText={(approved) => set({ approved })}
            keyboardType="decimal-pad"
            maxLength={12}
          />
        </View>
      </Row>
      <TextField
        label={t('claims.notes')}
        value={f.claim_notes}
        onChangeText={(claim_notes) => set({ claim_notes })}
        multiline
        maxLength={1000}
      />
      <Button label={t('hms.save')} onPress={() => save()} loading={busy} />
      {bill.insurer ? (
        <Button
          variant="ghost"
          label={t('claims.remove')}
          disabled={busy}
          onPress={() => save(true)}
        />
      ) : null}
    </>
  );
}
