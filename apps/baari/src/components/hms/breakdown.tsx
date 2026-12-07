import { View } from 'react-native';
import { AppText, Card, SectionTitle } from '@baari/ui';
import { Row } from '@/components/hms/ui';
import { inr } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** A card of labelled horizontal bars, largest first. Values are paise unless `format` says otherwise. */
export function Breakdown({
  title,
  rows,
  format = inr,
}: {
  title: string;
  rows: [string, number][];
  format?: (value: number) => string;
}) {
  const t = useT();
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      {rows.length === 0 ? <AppText color="textMuted">{t('hms.none')}</AppText> : null}
      {[...rows]
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => (
          <View key={label} style={{ gap: 4 }}>
            <Row>
              <AppText style={{ flex: 1 }}>{label}</AppText>
              <AppText variant="label">{format(value)}</AppText>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: '#E2E8F0' }}>
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${(Math.abs(value) / max) * 100}%`,
                  backgroundColor: '#0F766E',
                }}
              />
            </View>
          </View>
        ))}
    </Card>
  );
}
