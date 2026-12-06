import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminOrganization, OrgStatus } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
  maxDeskWidth,
  spacing,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { rupees, shortDate } from '@/lib/money';

type Filter = 'pending_verification' | 'all';

/**
 * Platform admin (docs/PLAN.md §3.5), web only: metrics, clinic verification, free-access overrides
 * and a read-only support view of a clinic's queues. Every action is checked in the database and
 * audit-logged; patient names are never shown here.
 */
export default function Admin() {
  const t = useT();
  const { ready, session, me } = useAuth();
  const [filter, setFilter] = useState<Filter>('pending_verification');
  const [search, setSearch] = useState('');
  const [supportClinic, setSupportClinic] = useState<string | null>(null);
  const [overrideOrg, setOverrideOrg] = useState<AdminOrganization | null>(null);
  const isAdmin = !!me?.profile.is_platform_admin;

  const metrics = useQuery({
    queryKey: ['admin-metrics'],
    enabled: isAdmin,
    queryFn: api.adminMetrics,
    refetchInterval: 60_000,
  });
  const orgs = useQuery({
    queryKey: ['admin-orgs', filter, search],
    enabled: isAdmin,
    queryFn: () =>
      api.adminListOrganizations(
        filter === 'all' ? null : filter,
        search.trim().length >= 2 ? search.trim() : null,
      ),
  });

  if (Platform.OS !== 'web') return <Redirect href="/" />;
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/login" />;
  if (!me) return <Loading />;
  if (!isAdmin) {
    return (
      <Screen>
        <Banner tone="warning">{t('admin.notAdmin')}</Banner>
      </Screen>
    );
  }

  const m = metrics.data;
  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('admin.title') }} />
      {m ? (
        <View style={styles.metrics}>
          <Metric label={t('admin.metric.paying')} value={String(m.paying)} />
          <Metric label={t('admin.metric.mrr')} value={`₹${rupees(m.mrr_paise)}`} />
          <Metric label={t('admin.metric.tokensToday')} value={String(m.tokens_today)} />
          <Metric label={t('admin.metric.tokens7d')} value={String(m.tokens_7d)} />
          <Metric label={t('admin.metric.activeClinics')} value={String(m.active_clinics_7d)} />
        </View>
      ) : null}
      {m ? (
        <AppText color="textMuted">
          {t('admin.metric.notifications', {
            sent: m.notifications_24h?.sent ?? 0,
            failed: m.notifications_24h?.failed ?? 0,
          })}
        </AppText>
      ) : null}

      <View style={styles.filters}>
        <ChipGroup
          options={[
            { value: 'pending_verification' as const, label: t('admin.filter.pending') },
            { value: 'all' as const, label: t('admin.filter.all') },
          ]}
          selected={[filter]}
          onToggle={setFilter}
        />
        <View style={styles.flex}>
          <TextField label={t('admin.search')} value={search} onChangeText={setSearch} />
        </View>
      </View>

      {orgs.isLoading ? <Loading /> : null}
      {orgs.data?.length === 0 ? <AppText color="textMuted">{t('admin.empty')}</AppText> : null}
      {orgs.data?.map((org) => (
        <OrgCard
          key={org.organization_id}
          org={org}
          onSupport={setSupportClinic}
          onOverride={() => setOverrideOrg(org)}
        />
      ))}

      {supportClinic ? (
        <SupportSheet clinicId={supportClinic} onClose={() => setSupportClinic(null)} />
      ) : null}
      {overrideOrg ? (
        <OverrideSheet org={overrideOrg} onClose={() => setOverrideOrg(null)} />
      ) : null}
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.metric}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="title">{value}</AppText>
    </Card>
  );
}

function OrgCard(props: {
  org: AdminOrganization;
  onSupport: (clinicId: string) => void;
  onOverride: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { org } = props;

  async function setStatus(status: OrgStatus) {
    setBusy(true);
    setError(null);
    try {
      await api.adminSetOrganizationStatus(org.organization_id, status);
      await queryClient.invalidateQueries({ queryKey: ['admin-orgs'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.flex}>
          {org.name}
        </AppText>
        <Badge
          tone={
            org.status === 'active' ? 'success' : org.status === 'suspended' ? 'danger' : 'warning'
          }
          label={t(`orgStatus.${org.status}` as MessageKey)}
        />
        {org.subscription_status ? (
          <Badge
            label={`${org.plan_code ?? ''} · ${t(`subStatus.${org.subscription_status}` as MessageKey)}`}
          />
        ) : null}
      </View>
      <AppText color="textMuted">
        {t('admin.owner', { name: org.owner_name ?? '–', phone: org.owner_phone ?? '' })} ·{' '}
        {shortDate(org.created_at)} · {t('admin.tokens7d', { count: org.tokens_7d })}
      </AppText>
      {org.doctors.map((d, i) => (
        <AppText key={i}>
          {d.name}
          {d.registration_number
            ? ` · ${t('admin.registration', {
                no: d.registration_number,
                council: d.registration_council ?? '–',
              })}`
            : ''}
        </AppText>
      ))}
      {org.override_until ? (
        <AppText color="textMuted">
          {t('billing.override', { date: shortDate(org.override_until) })}
        </AppText>
      ) : org.trial_ends_at && org.subscription_status === 'trialing' ? (
        <AppText color="textMuted">
          {t('billing.status.trialing', { date: shortDate(org.trial_ends_at) })}
        </AppText>
      ) : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <View style={styles.actions}>
        {org.status !== 'active' ? (
          <Button
            label={org.status === 'suspended' ? t('admin.reactivate') : t('admin.verify')}
            loading={busy}
            onPress={() => void setStatus('active')}
          />
        ) : (
          <Button
            label={t('admin.suspend')}
            variant="ghost"
            loading={busy}
            onPress={() => void setStatus('suspended')}
          />
        )}
        <Button label={t('admin.override')} variant="secondary" onPress={props.onOverride} />
        {org.clinics.map((c) => (
          <Button
            key={c.clinic_id}
            label={`${t('admin.support')}: ${c.name}${c.city ? `, ${c.city}` : ''}`}
            variant="ghost"
            onPress={() => props.onSupport(c.clinic_id)}
          />
        ))}
      </View>
    </Card>
  );
}

function OverrideSheet({ org, onClose }: { org: AdminOrganization; onClose: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [plan, setPlan] = useState(org.plan_code ?? 'clinic');
  const [months, setMonths] = useState(1);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(remove: boolean) {
    setBusy(true);
    setError(null);
    try {
      let until: string | null = null;
      if (!remove) {
        const d = new Date();
        d.setMonth(d.getMonth() + months);
        until = d.toISOString();
      }
      await api.adminOverrideSubscription(org.organization_id, plan, until, note.trim());
      await queryClient.invalidateQueries({ queryKey: ['admin-orgs'] });
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible onClose={onClose} title={`${t('admin.override')}: ${org.name}`}>
      <ChipGroup
        label={t('admin.overridePlan')}
        options={['starter', 'clinic', 'hospital'].map((p) => ({ value: p, label: p }))}
        selected={[plan]}
        onToggle={setPlan}
      />
      <ChipGroup
        label={t('admin.overrideMonths')}
        options={[1, 2, 3, 6, 12].map((n) => ({ value: n, label: String(n) }))}
        selected={[months]}
        onToggle={setMonths}
      />
      <TextField
        label={t('admin.overrideNote')}
        value={note}
        onChangeText={setNote}
        maxLength={300}
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button
        label={t('admin.overrideSave')}
        disabled={note.trim().length < 3}
        loading={busy}
        onPress={() => void save(false)}
      />
      {org.override_until ? (
        <Button
          label={t('admin.removeOverride')}
          variant="ghost"
          disabled={note.trim().length < 3}
          onPress={() => void save(true)}
        />
      ) : null}
    </Sheet>
  );
}

function SupportSheet({ clinicId, onClose }: { clinicId: string; onClose: () => void }) {
  const t = useT();
  const overview = useQuery({
    queryKey: ['admin-clinic', clinicId],
    queryFn: () => api.adminClinicOverview(clinicId),
    refetchInterval: 15_000,
  });
  const o = overview.data;
  return (
    <Sheet visible onClose={onClose} title={`${t('admin.support')}: ${o?.name ?? ''}`}>
      {!o ? <Loading /> : null}
      {o && o.queues.length === 0 ? (
        <AppText color="textMuted">{t('admin.noQueues')}</AppText>
      ) : null}
      {o?.queues.map((q, i) => (
        <View key={i} style={styles.queue}>
          <SectionTitle>
            {q.doctor} · {q.session}
          </SectionTitle>
          <AppText>
            {t('clinicPage.nowServing', { no: q.state.current_token_no ?? '–' })} ·{' '}
            {t('clinicPage.waiting', { count: q.state.waiting_count })} · {q.state.status} · v
            {q.state.version}
          </AppText>
          <AppText color="textMuted">
            {Object.entries(q.counts ?? {})
              .map(([status, n]) => `${t(`status.${status}` as MessageKey)}: ${n}`)
              .join(' · ')}
          </AppText>
          {q.last_events.map((e, j) => (
            <AppText key={j} variant="caption" color="textMuted">
              {new Date(e.at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} · #
              {e.token_no} · {e.type}
            </AppText>
          ))}
        </View>
      ))}
      <Button label={t('common.close')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metric: { minWidth: 160, flexGrow: 1 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1, minWidth: 200 },
  queue: { gap: spacing.xs },
});
