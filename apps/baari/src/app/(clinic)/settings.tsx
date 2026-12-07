import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { INVITABLE_ROLES, normalizeEmail, normalizeIndianMobile } from '@baari/core';
import { toBaariError, type Tables } from '@baari/api';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ChipGroup,
  ListRow,
  Screen,
  SectionTitle,
  TextField,
} from '@baari/ui';
import { DoctorForm } from '@/components/doctor-form';
import { useAuth } from '@/lib/auth';
import { api, supabase } from '@/lib/backend';
import { useClinicDoctors } from '@/lib/clinic-data';
import { useErrorText } from '@/lib/errors';
import { LOGIN_METHOD } from '@/lib/features';
import type { MessageKey } from '@baari/i18n';
import { useT } from '@/lib/i18n';
import { clinicLink } from '@/lib/links';

export default function ClinicSettings() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { activeClinic, me, setActiveClinicId, signOut, refreshMe } = useAuth();
  const isOwner = activeClinic?.role === 'owner';
  const orgId = activeClinic?.organizationId;
  const doctors = useClinicDoctors(activeClinic?.id);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [addingDoctor, setAddingDoctor] = useState(false);

  const clinic = useQuery({
    queryKey: ['clinic', activeClinic?.id],
    enabled: !!activeClinic,
    queryFn: async () => {
      const [c, s, sub] = await Promise.all([
        supabase.from('clinics').select('*').eq('id', activeClinic!.id).single(),
        supabase
          .from('clinic_secrets')
          .select('desk_qr_code')
          .eq('clinic_id', activeClinic!.id)
          .maybeSingle(),
        supabase
          .from('subscriptions')
          .select('status, trial_ends_at, plan:plans(name)')
          .eq('organization_id', orgId!)
          .maybeSingle(),
      ]);
      if (c.error) throw toBaariError(c.error);
      return { clinic: c.data, deskCode: s.data?.desk_qr_code ?? null, subscription: sub.data };
    },
  });
  const members = useQuery({
    queryKey: ['org-members', orgId],
    enabled: !!orgId && isOwner,
    queryFn: () => api.getOrgMembers(orgId!),
  });

  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState<(typeof INVITABLE_ROLES)[number]>('receptionist');
  const [roleFor, setRoleFor] = useState<string | null>(null);

  const act = async (fn: () => Promise<unknown>, success: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(success);
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (!activeClinic) return null;
  const allClinics = (me?.memberships ?? []).flatMap((m) => m.organization.clinics);
  const sub = clinic.data?.subscription as {
    status: string;
    trial_ends_at: string | null;
    plan: { name: string } | null;
  } | null;

  return (
    <Screen>
      <Stack.Screen options={{ title: t('settings.title') }} />
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="success">{notice}</Banner> : null}

      {allClinics.length > 1 ? (
        <ChipGroup
          label={t('settings.switchClinic')}
          options={allClinics.map((c) => ({ value: c.id, label: c.name }))}
          selected={[activeClinic.id]}
          onToggle={setActiveClinicId}
        />
      ) : null}

      {!isOwner ? <Banner tone="info">{t('settings.ownerOnly')}</Banner> : null}

      {isOwner ? (
        <>
          <SectionTitle>{t('settings.clinicDetails')}</SectionTitle>
          {clinic.data ? (
            <ClinicDetailsForm
              key={clinic.data.clinic.updated_at}
              clinic={clinic.data.clinic}
              onSave={(form) =>
                act(async () => {
                  const { error: e } = await supabase
                    .from('clinics')
                    .update({ ...form, pincode: form.pincode || null })
                    .eq('id', activeClinic.id);
                  if (e) throw e;
                  await refreshMe();
                }, t('common.saved'))
              }
            />
          ) : null}
        </>
      ) : null}

      <SectionTitle>{t('doctor.title')}</SectionTitle>
      <Card>
        {(doctors.data ?? []).map((d) => (
          <ListRow
            key={d.id}
            title={d.display_name}
            subtitle={[d.speciality, `${d.doctor_sessions.length} ${t('doctor.timings')}`]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => router.push({ pathname: '/doctor/[id]', params: { id: d.id } })}
          />
        ))}
        {isOwner && !addingDoctor ? (
          <Button
            label={t('doctor.add')}
            variant="secondary"
            onPress={() => setAddingDoctor(true)}
          />
        ) : null}
        {isOwner && addingDoctor ? (
          <DoctorForm
            clinicId={activeClinic.id}
            onSaved={(id) => {
              setAddingDoctor(false);
              void queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
              router.push({ pathname: '/doctor/[id]', params: { id } });
            }}
          />
        ) : null}
      </Card>

      {isOwner && orgId ? (
        <>
          <SectionTitle>{t('settings.staff')}</SectionTitle>
          <Card>
            {(members.data?.members ?? []).map((m) => (
              <View key={m.membership_id}>
                <ListRow
                  title={m.name ?? m.email ?? m.phone ?? ''}
                  subtitle={[t(`role.${m.role}`), m.email ?? m.phone].filter(Boolean).join(' · ')}
                  onPress={
                    m.role === 'owner'
                      ? undefined
                      : () => setRoleFor((x) => (x === m.membership_id ? null : m.membership_id))
                  }
                  right={
                    m.role === 'owner' ? (
                      <Badge label={t('role.owner')} />
                    ) : (
                      <Button
                        label={t('settings.remove')}
                        variant="ghost"
                        onPress={() =>
                          act(() => api.removeMember(m.membership_id), t('common.saved'))
                        }
                      />
                    )
                  }
                />
                {roleFor === m.membership_id ? (
                  <ChipGroup
                    label={t('settings.changeRole')}
                    options={INVITABLE_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))}
                    selected={[m.role]}
                    onToggle={(role) =>
                      act(async () => {
                        await api.setMemberRole(orgId, m.profile_id, role);
                        setRoleFor(null);
                        await queryClient.invalidateQueries({ queryKey: ['org-members', orgId] });
                      }, t('common.saved'))
                    }
                  />
                ) : null}
              </View>
            ))}
            {(members.data?.invites ?? []).length ? (
              <AppText variant="label">{t('settings.pendingInvites')}</AppText>
            ) : null}
            {(members.data?.invites ?? []).map((i) => (
              <ListRow
                key={i.invite_id}
                title={i.email ?? i.phone ?? ''}
                subtitle={t(`role.${i.role}`)}
              />
            ))}
            {LOGIN_METHOD === 'email' ? (
              <TextField
                label={t('settings.inviteEmail')}
                value={invitePhone}
                onChangeText={setInvitePhone}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={254}
              />
            ) : (
              <TextField
                label={t('settings.invitePhone')}
                value={invitePhone}
                onChangeText={setInvitePhone}
                keyboardType="phone-pad"
                maxLength={16}
              />
            )}
            <ChipGroup
              label={t('settings.inviteRole')}
              options={INVITABLE_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))}
              selected={[inviteRole]}
              onToggle={setInviteRole}
            />
            <Button
              label={t('settings.invite')}
              onPress={() => {
                if (LOGIN_METHOD === 'email') {
                  const email = normalizeEmail(invitePhone);
                  if (!email) return setError(t('auth.email.invalid'));
                  return void act(async () => {
                    await api.inviteMemberByEmail(orgId, email, inviteRole);
                    setInvitePhone('');
                  }, t('settings.inviteSentEmail'));
                }
                const e164 = normalizeIndianMobile(invitePhone);
                if (!e164) return setError(t('auth.phone.invalid'));
                void act(async () => {
                  await api.inviteMember(orgId, e164, inviteRole);
                  setInvitePhone('');
                }, t('settings.inviteSent'));
              }}
            />
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('clinic.settings.patientLink')}</SectionTitle>
      <AppText color="textMuted">{t('clinic.settings.patientLinkHint')}</AppText>
      <AppText selectable>{clinicLink(activeClinic.slug)}</AppText>
      <Button label={t('poster.open')} variant="secondary" onPress={() => router.push('/poster')} />
      {isOwner ? (
        <Button
          label={t('screens.title')}
          variant="secondary"
          onPress={() => router.push('/screens')}
        />
      ) : null}
      {isOwner || activeClinic.role === 'doctor' ? (
        <Button
          label={t('reports.title')}
          variant="secondary"
          onPress={() => router.push('/reports')}
        />
      ) : null}

      {clinic.data?.deskCode ? (
        <>
          <SectionTitle>{t('settings.deskCode')}</SectionTitle>
          <Card>
            <AppText variant="display" align="center" selectable>
              {clinic.data.deskCode}
            </AppText>
            <AppText color="textMuted">{t('settings.deskCodeHint')}</AppText>
          </Card>
        </>
      ) : null}

      {isOwner && sub ? (
        <>
          <SectionTitle>{t('settings.subscription')}</SectionTitle>
          <Card>
            <AppText>
              {t('settings.planStatus', {
                plan: sub.plan?.name ?? '',
                status: t(`subStatus.${sub.status}` as MessageKey),
              })}
            </AppText>
            {sub.status === 'trialing' && sub.trial_ends_at ? (
              <AppText color="textMuted">
                {t('settings.trialUntil', {
                  date: new Date(sub.trial_ends_at).toLocaleDateString('en-IN'),
                })}
              </AppText>
            ) : null}
            <Button
              label={t('billing.title')}
              variant="secondary"
              onPress={() => router.push('/billing')}
            />
          </Card>
        </>
      ) : null}

      <Button
        label={t('common.signOut')}
        variant="ghost"
        onPress={() => signOut().then(() => router.replace('/login'))}
      />
    </Screen>
  );
}

type ClinicForm = {
  name: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
};

function ClinicDetailsForm({
  clinic,
  onSave,
}: {
  clinic: Tables<'clinics'>;
  onSave: (form: ClinicForm) => void;
}) {
  const t = useT();
  const [form, setForm] = useState<ClinicForm>({
    name: clinic.name,
    address_line: clinic.address_line ?? '',
    city: clinic.city ?? '',
    state: clinic.state ?? '',
    pincode: clinic.pincode ?? '',
  });
  return (
    <Card>
      <TextField
        label={t('clinic.field.name')}
        value={form.name}
        onChangeText={(v) => setForm({ ...form, name: v })}
        maxLength={120}
      />
      <TextField
        label={t('clinic.field.address')}
        value={form.address_line}
        onChangeText={(v) => setForm({ ...form, address_line: v })}
        maxLength={300}
      />
      <TextField
        label={t('clinic.field.city')}
        value={form.city}
        onChangeText={(v) => setForm({ ...form, city: v })}
        maxLength={80}
      />
      <TextField
        label={t('clinic.field.state')}
        value={form.state}
        onChangeText={(v) => setForm({ ...form, state: v })}
        maxLength={80}
      />
      <TextField
        label={t('clinic.field.pincode')}
        value={form.pincode}
        onChangeText={(v) => setForm({ ...form, pincode: v })}
        keyboardType="number-pad"
        maxLength={6}
      />
      <Button label={t('common.save')} onPress={() => onSave(form)} />
    </Card>
  );
}
