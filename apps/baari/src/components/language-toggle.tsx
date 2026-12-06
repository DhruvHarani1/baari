import { Pressable, StyleSheet, View } from 'react-native';
import { LANGUAGES } from '@baari/i18n';
import { AppText, colors, radius, spacing, touchTarget } from '@baari/ui';
import { useLanguage, useT } from '@/lib/i18n';

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();
  const t = useT();
  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('language.choose')}
    >
      {LANGUAGES.map((lang) => {
        const selected = lang === language;
        return (
          <Pressable
            key={lang}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => setLanguage(lang)}
            style={[styles.option, selected && styles.selected]}
          >
            <AppText variant="label" color={selected ? 'onPrimary' : 'primary'}>
              {t(`language.${lang}`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  selected: { backgroundColor: colors.primary },
});
