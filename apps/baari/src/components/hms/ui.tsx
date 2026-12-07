import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText, Badge, colors, radius, spacing, type BadgeTone } from '@baari/ui';

/** Row of children that wraps on small screens. */
export function Row({ children, gap = spacing.sm }: { children: ReactNode; gap?: number }) {
  return <View style={[styles.row, { gap }]}>{children}</View>;
}

/** Grid of equal cells: two columns on phones, more on wide screens. */
export function Grid({
  children,
  min = 220,
  phoneCols = 2,
}: {
  children: ReactNode;
  min?: number;
  /** Columns on narrow phones (number cards fit two per row). */
  phoneCols?: number;
}) {
  const { width } = useWindowDimensions();
  const cols = Math.max(
    width < 700 ? phoneCols : 1,
    Math.min(4, Math.floor(Math.min(width, 1200) / min)),
  );
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : [children];
  return (
    <View style={styles.grid}>
      {items.map((child, i) => (
        <View key={i} style={{ width: `${100 / cols}%`, padding: spacing.xs }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** A number with a label (dashboard tile). */
export function Stat({
  label,
  value,
  hint,
  tone = 'neutral',
  onPress,
}: {
  label: string;
  value: string | number;
  hint?: string | null;
  tone?: BadgeTone | 'primary';
  onPress?: () => void;
}) {
  const accent =
    tone === 'primary'
      ? colors.primary
      : tone === 'success'
        ? colors.success
        : tone === 'warning'
          ? colors.warning
          : tone === 'danger'
            ? colors.danger
            : colors.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.stat, pressed && { backgroundColor: colors.surface }]}
    >
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="title" style={{ color: accent }}>
        {value}
      </AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </Pressable>
  );
}

/** Large tappable tile for a module on the home screen. */
export function Tile({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: string;
  title: string;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <AppText style={styles.tileIcon}>{icon}</AppText>
      <View style={styles.flex}>
        <AppText variant="heading">{title}</AppText>
        {hint ? (
          <AppText variant="caption" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Single-choice tabs. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(tab.value)}
            style={[styles.tab, on && styles.tabOn]}
          >
            <AppText variant="label" color={on ? 'primary' : 'textMuted'}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Label: value pair on one line. */
export function Field({ label, value }: { label: string; value?: ReactNode }) {
  if (value == null || value === '') return null;
  return (
    <View style={styles.field}>
      <AppText variant="caption" color="textMuted" style={styles.fieldLabel}>
        {label}
      </AppText>
      <AppText style={styles.flex}>{value}</AppText>
    </View>
  );
}

/** A simple table: header + rows of cells; on phones it stays scrollable sideways by width. */
export function Table({
  columns,
  rows,
}: {
  columns: { label: string; flex?: number; align?: 'left' | 'right' }[];
  rows: ReactNode[][];
}) {
  return (
    <View style={styles.table}>
      <View style={[styles.tr, styles.th]}>
        {columns.map((c, i) => (
          <AppText
            key={i}
            variant="caption"
            color="textMuted"
            align={c.align}
            style={{ flex: c.flex ?? 1 }}
          >
            {c.label}
          </AppText>
        ))}
      </View>
      {rows.map((cells, r) => (
        <View key={r} style={styles.tr}>
          {cells.map((cell, i) => (
            <View key={i} style={{ flex: columns[i]?.flex ?? 1 }}>
              {typeof cell === 'string' || typeof cell === 'number' ? (
                <AppText align={columns[i]?.align}>{cell}</AppText>
              ) : (
                cell
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function StatusBadge({ label, tone }: { label: string; tone: BadgeTone }) {
  return <Badge label={label} tone={tone} />;
}

/** Text link styled button (small). */
export function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <AppText variant="label" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

export const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  stat: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 2,
    backgroundColor: colors.background,
    minHeight: 104,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    backgroundColor: colors.background,
    minHeight: 84,
  },
  tileIcon: { fontSize: 30, lineHeight: 36 },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: colors.primary },
  field: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  fieldLabel: { width: 150, paddingTop: 2 },
  table: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  tr: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  th: { backgroundColor: colors.surface, borderTopWidth: 0 },
  link: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.xs },
});

/** Previous / today / next day buttons with the date shown. */
export function DayNav({
  date,
  today,
  onChange,
  label,
  todayLabel,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
  label: string;
  todayLabel: string;
}) {
  const shift = (days: number) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    onChange(d.toISOString().slice(0, 10));
  };
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <LinkButton label="◀" onPress={() => shift(-1)} />
      <AppText variant="heading">{label}</AppText>
      <LinkButton label="▶" onPress={() => shift(1)} />
      {date !== today ? <LinkButton label={todayLabel} onPress={() => onChange(today)} /> : null}
    </View>
  );
}
