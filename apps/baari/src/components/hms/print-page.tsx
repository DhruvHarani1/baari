import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { AppText, Button, colors, spacing } from '@baari/ui';
import { fmtDateTime } from '@/lib/hms';
import { useT } from '@/lib/i18n';

const PRINT_CSS = `
@media print {
  #noprint-toolbar { display: none !important; }
  body { background: #fff !important; }
  @page { size: A4; margin: 12mm; }
}`;

/** A4-like printable page with the hospital header. On the web "Print" opens the print dialog. */
export function PrintPage({
  title,
  clinic,
  children,
}: {
  title: string;
  clinic:
    | { name: string; address_line?: string | null; city?: string | null; phone?: string | null }
    | null
    | undefined;
  children: ReactNode;
}) {
  const t = useT();
  const web = Platform.OS === 'web';
  return (
    <View style={styles.outer}>
      <Stack.Screen options={{ headerShown: false, title }} />
      {web ? <style>{PRINT_CSS}</style> : null}
      <View style={styles.toolbar} nativeID="noprint-toolbar">
        <Button
          variant="ghost"
          label="←"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/hospital'))}
        />
        {web ? (
          <Button
            label={`🖨️ ${t('hms.print')}`}
            onPress={() => (globalThis as { print?: () => void }).print?.()}
          />
        ) : null}
      </View>
      <View style={styles.page}>
        {clinic ? (
          <View style={styles.header}>
            <AppText variant="title" color="primary">
              {clinic.name}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {[clinic.address_line, clinic.city, clinic.phone].filter(Boolean).join(' · ')}
            </AppText>
          </View>
        ) : null}
        <AppText variant="heading" align="center" style={styles.title}>
          {title}
        </AppText>
        {children}
        <AppText
          variant="caption"
          color="textMuted"
          align="right"
          style={{ marginTop: spacing.xl }}
        >
          {t('hms.printedOn', { date: fmtDateTime(new Date().toISOString()) })}
        </AppText>
      </View>
    </View>
  );
}

/** Two-column key/value grid for print headers (patient details etc.). */
export function PrintInfo({ items }: { items: [string, string | number | null | undefined][] }) {
  return (
    <View style={styles.info}>
      {items
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => (
          <View key={k} style={styles.infoItem}>
            <AppText variant="caption" color="textMuted">
              {k}
            </AppText>
            <AppText variant="label">{String(v)}</AppText>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.surface },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.md,
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
  },
  page: {
    backgroundColor: colors.background,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    flexGrow: 1,
  },
  header: {
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  title: { textTransform: 'uppercase', letterSpacing: 1 },
  info: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  infoItem: { width: '33%', minWidth: 160, paddingVertical: 4, paddingRight: spacing.sm },
});
