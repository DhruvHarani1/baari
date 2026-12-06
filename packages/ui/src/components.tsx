import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import {
  colors,
  maxContentWidth,
  radius,
  spacing,
  touchTarget,
  typography,
  type ColorName,
  type TextVariant,
} from './tokens';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
}

export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[typography[variant], { color: colors[color] }, align && { textAlign: align }, style]}
    />
  );
}

export interface ScreenProps {
  children: ReactNode;
  /** Max content width on web; pass `null` for full width (e.g. TV display). */
  maxWidth?: number | null;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Page container: background, padding, and a centred column on wide web screens. */
export function Screen({
  children,
  maxWidth = maxContentWidth,
  scroll = true,
  style,
}: ScreenProps) {
  const inner = (
    <View style={[styles.screenInner, maxWidth !== null && { maxWidth }, style]}>{children}</View>
  );
  return scroll ? (
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>
      {inner}
    </ScrollView>
  ) : (
    <View style={[styles.screen, styles.screenContent]}>{inner}</View>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'normal' | 'huge';
  disabled?: boolean;
  loading?: boolean;
  /** Second line under the label, e.g. "Calls #16" under NEXT. */
  sublabel?: string;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'normal',
  disabled,
  loading,
  sublabel,
  accessibilityHint,
}: ButtonProps) {
  const inactive = disabled || loading;
  const fg = variant === 'primary' ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sublabel ? `${label}, ${sublabel}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'huge' && styles.buttonHuge,
        variant === 'primary' && {
          backgroundColor: pressed ? colors.primaryPressed : colors.primary,
        },
        variant === 'secondary' && [
          styles.buttonSecondary,
          pressed && { backgroundColor: colors.primarySoft },
        ],
        variant === 'ghost' && pressed && { backgroundColor: colors.surface },
        inactive && styles.buttonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          <Text style={[size === 'huge' ? typography.display : typography.label, { color: fg }]}>
            {label}
          </Text>
          {sublabel ? <Text style={[typography.body, { color: fg }]}>{sublabel}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger';

const badgeTones: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surface, fg: colors.textMuted },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const c = badgeTones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[typography.caption, { color: c.fg, fontWeight: '600' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { flexGrow: 1, alignItems: 'center', padding: spacing.lg },
  screenInner: { width: '100%', gap: spacing.lg },
  button: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonHuge: { minHeight: 140, borderRadius: radius.lg },
  buttonSecondary: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.background,
  },
  buttonDisabled: { opacity: 0.5 },
  card: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
});
