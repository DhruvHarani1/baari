import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { PrintInfo, PrintPage } from '@/components/hms/print-page';
import { Table } from '@/components/hms/ui';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, useAgeSex } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Printable lab report: completed tests only, abnormal values marked. */
export default function PrintLabReport() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useQuery({ queryKey: ['lab-order', id], queryFn: () => api.getLabOrder(id) });
  if (order.isLoading) return <Loading />;
  if (!order.data) return <Banner tone="danger">{errorText(order.error)}</Banner>;
  const o = order.data;
  return (
    <ScrollView>
      <PrintPage title={t('lab.report')} clinic={o.clinic}>
        <PrintInfo
          items={[
            [t('patients.name'), o.patient.full_name],
            [t('patients.uhid'), o.patient.uhid],
            [`${t('patients.age')} / ${t('patients.sex')}`, ageSex(o.patient)],
            [t('lab.order'), o.order_no],
            [t('hms.date'), fmtDateTime(o.ordered_at)],
            [t('lab.collect'), o.collected_at ? fmtDateTime(o.collected_at) : null],
            [t('lab.status.completed'), o.completed_at ? fmtDateTime(o.completed_at) : null],
            [t('lab.orderedBy', { name: '' }).trim(), o.doctor_name ?? o.ordered_by_name],
          ]}
        />
        {o.items
          .filter((i) => i.is_done)
          .map((i) => (
            <View key={i.id} style={{ gap: spacing.xs, marginTop: spacing.md }}>
              <AppText variant="heading">{i.name}</AppText>
              <Table
                columns={[
                  { label: t('lab.paramName'), flex: 2 },
                  { label: t('lab.result'), flex: 1, align: 'right' },
                  { label: t('lab.unit'), flex: 0.8 },
                  { label: t('lab.refRange'), flex: 1.4 },
                ]}
                rows={(i.results ?? []).map((r) => [
                  r.name,
                  <AppText key="v" variant={r.flag ? 'label' : 'body'}>
                    {`${r.value ?? ''}${r.flag ? ` (${r.flag})` : ''}`}
                  </AppText>,
                  r.unit ?? '',
                  r.ref ?? '',
                ])}
              />
              {i.result_note ? (
                <AppText>{`${t('lab.resultNote')}: ${i.result_note}`}</AppText>
              ) : null}
            </View>
          ))}
        <AppText color="textMuted" style={{ textAlign: 'center', marginTop: spacing.lg }}>
          {t('lab.endOfReport')}
        </AppText>
        <View style={{ marginTop: spacing.xxl, alignItems: 'flex-end' }}>
          <AppText color="textMuted">{t('hms.signature')}</AppText>
        </View>
      </PrintPage>
    </ScrollView>
  );
}
