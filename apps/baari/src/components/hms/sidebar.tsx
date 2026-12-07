import { Pressable, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { modulesFor } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { AppText, colors, radius, spacing } from '@baari/ui';
import { useAuth } from '@/lib/auth';
import { MODULE_ROUTES } from '@/lib/hms-nav';
import { useT } from '@/lib/i18n';

/** Left navigation on wide (desk) screens. */
export function Sidebar() {
  const t = useT();
  const pathname = usePathname();
  const { activeClinic } = useAuth();
  const items = [
    { key: 'home', href: '/hospital', icon: '🏥', label: t('hms.home') },
    ...modulesFor(activeClinic?.role).map((m) => ({
      key: m,
      href: MODULE_ROUTES[m].href,
      icon: MODULE_ROUTES[m].icon,
      label: t(`hms.module.${m}` as MessageKey),
    })),
    { key: 'settings', href: '/settings', icon: '🔧', label: t('hms.module.settings') },
  ];
  return (
    <View style={styles.bar}>
      <View style={styles.brand}>
        <AppText variant="heading" color="primary">
          {t('app.name')}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={2}>
          {activeClinic?.name}
        </AppText>
      </View>
      {items.map((item) => {
        const on = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Pressable
            key={item.key}
            accessibilityRole="link"
            accessibilityState={{ selected: on }}
            onPress={() => router.navigate(item.href as never)}
            style={({ pressed }) => [
              styles.item,
              on && styles.itemOn,
              pressed && !on && { backgroundColor: colors.surface },
            ]}
          >
            <AppText>{item.icon}</AppText>
            <AppText variant="label" color={on ? 'primary' : 'text'}>
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: 232,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    backgroundColor: colors.background,
    padding: spacing.md,
    gap: 2,
  },
  brand: { paddingHorizontal: spacing.sm, paddingVertical: spacing.md, gap: 2 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
    borderRadius: radius.sm,
  },
  itemOn: { backgroundColor: colors.primarySoft },
});
