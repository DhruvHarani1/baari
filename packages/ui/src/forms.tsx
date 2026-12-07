import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import { AppText } from './components';
import { colors, maxContentWidth, radius, spacing, touchTarget, typography } from './tokens';

export interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string | null;
  keyboardType?: KeyboardTypeOptions;
  autoComplete?: TextInputProps['autoComplete'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  /** Big centred digits, for OTP. */
  large?: boolean;
  /** Several lines of text (notes, summaries). */
  multiline?: boolean;
}

export function TextField(props: TextFieldProps) {
  const { label, hint, error, large, ...input } = props;
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          large && styles.inputLarge,
          input.multiline && styles.inputMultiline,
          error ? styles.inputError : null,
        ]}
      />
      {error || hint ? (
        <AppText
          variant="caption"
          color={error ? 'danger' : 'textMuted'}
          accessibilityLiveRegion="polite"
        >
          {error ?? hint}
        </AppText>
      ) : null}
    </View>
  );
}

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';
const bannerColors: Record<
  BannerTone,
  { bg: string; fg: 'primary' | 'success' | 'warning' | 'danger' }
> = {
  info: { bg: colors.primarySoft, fg: 'primary' },
  success: { bg: colors.successSoft, fg: 'success' },
  warning: { bg: colors.warningSoft, fg: 'warning' },
  danger: { bg: colors.dangerSoft, fg: 'danger' },
};

/** Inline message (errors, notices). Announced by screen readers. */
export function Banner({ tone = 'info', children }: { tone?: BannerTone; children: ReactNode }) {
  const c = bannerColors[tone];
  return (
    <View
      style={[styles.banner, { backgroundColor: c.bg }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <AppText color={c.fg}>{children}</AppText>
    </View>
  );
}

/** Bottom sheet on phones, centred dialog on wide web screens. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            keyboardShouldPersistTaps="handled"
          >
            <AppText variant="title">{title}</AppText>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

/** Single or multiple choice as a row of chips. */
export function ChipGroup<T extends string | number>({
  options,
  selected,
  onToggle,
  label,
}: {
  options: readonly ChipOption<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  label?: string;
}) {
  return (
    <View style={styles.field}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View style={styles.chips}>
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(o.value)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <AppText variant="label" color={on ? 'onPrimary' : 'primary'}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <AppText style={styles.flex}>{label}</AppText>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}

/** Tappable row in a list (settings, people, tokens). */
export function ListRow({
  title,
  subtitle,
  right,
  onPress,
}: {
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={styles.flex}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <AppText variant="heading" style={styles.section}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: spacing.xs },
  input: {
    minHeight: touchTarget,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    backgroundColor: colors.background,
    ...typography.body,
  },
  inputLarge: { ...typography.title, textAlign: 'center', letterSpacing: 8 },
  inputMultiline: { minHeight: 96, paddingTop: 10, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  banner: { padding: spacing.md, borderRadius: radius.md },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '92%',
  },
  sheetContent: { padding: spacing.xl, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  chipOn: { backgroundColor: colors.primary },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget + 8,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  section: { marginTop: spacing.md },
});
