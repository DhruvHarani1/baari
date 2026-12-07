import { View } from 'react-native';
import { PAYMENT_METHODS, type PaymentMethod } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { ChipGroup, TextField, spacing } from '@baari/ui';
import { useT } from '@/lib/i18n';

export interface PaymentDraft {
  amount: string;
  method: PaymentMethod;
  reference: string;
}

/** Amount, method (cash/UPI/card…) and reference for a payment. */
export function PaymentFields({
  value,
  onChange,
  methods = PAYMENT_METHODS,
  amountLabel,
}: {
  value: PaymentDraft;
  onChange: (v: PaymentDraft) => void;
  methods?: readonly PaymentMethod[];
  amountLabel?: string;
}) {
  const t = useT();
  return (
    <View style={{ gap: spacing.md }}>
      <TextField
        label={amountLabel ?? t('hms.amount')}
        value={value.amount}
        onChangeText={(amount) => onChange({ ...value, amount })}
        keyboardType="decimal-pad"
        maxLength={12}
      />
      <ChipGroup
        label={t('bills.method')}
        options={methods.map((m) => ({ value: m, label: t(`bills.method.${m}` as MessageKey) }))}
        selected={[value.method]}
        onToggle={(method) => onChange({ ...value, method })}
      />
      {value.method !== 'cash' ? (
        <TextField
          label={t('bills.reference')}
          value={value.reference}
          onChangeText={(reference) => onChange({ ...value, reference })}
          autoCapitalize="characters"
          maxLength={60}
        />
      ) : null}
    </View>
  );
}
