import { ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppText, Banner, spacing } from '@baari/ui';
import { Loading } from '@/components/loading';
import { BillLines, PaymentList } from '@/components/hms/bill-view';
import { PrintInfo, PrintPage } from '@/components/hms/print-page';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { fmtDateTime, useAgeSex } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Printable bill / receipt. */
export default function PrintBill() {
  const t = useT();
  const errorText = useErrorText();
  const ageSex = useAgeSex();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bill = useQuery({ queryKey: ['bill', id], queryFn: () => api.getBill(id) });
  if (bill.isLoading) return <Loading />;
  if (!bill.data) return <Banner tone="danger">{errorText(bill.error)}</Banner>;
  const b = bill.data;
  return (
    <ScrollView>
      <PrintPage title={t('bills.receipt')} clinic={b.clinic}>
        {b.clinic.gstin ? (
          <AppText variant="caption">{t('bills.gstin', { gstin: b.clinic.gstin })}</AppText>
        ) : null}
        <PrintInfo
          items={[
            [t('bills.billNo'), b.bill_no],
            [t('hms.date'), fmtDateTime(b.finalized_at ?? b.created_at)],
            [t('patients.name'), b.patient?.full_name ?? b.customer_name],
            [t('patients.uhid'), b.patient?.uhid],
            [`${t('patients.age')} / ${t('patients.sex')}`, b.patient ? ageSex(b.patient) : null],
            [t('patients.phone'), b.patient?.phone],
          ]}
        />
        {b.status === 'cancelled' ? (
          <AppText color="danger" variant="title">
            {t('bills.status.cancelled')}
          </AppText>
        ) : null}
        <BillLines bill={b} />
        <AppText variant="heading">{t('bills.payments')}</AppText>
        <PaymentList bill={b} />
        <View
          style={{ marginTop: spacing.xxl, flexDirection: 'row', justifyContent: 'space-between' }}
        >
          <AppText color="textMuted">{t('bills.thankYou')}</AppText>
          <AppText color="textMuted">{t('hms.signature')}</AppText>
        </View>
      </PrintPage>
    </ScrollView>
  );
}
