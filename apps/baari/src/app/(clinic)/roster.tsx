import { useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SHIFT_KINDS, type Roster, type ShiftKind } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  maxDeskWidth,
  Screen,
  Sheet,
  TextField,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { LinkButton, Row } from '@/components/hms/ui';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/backend';
import { useErrorText } from '@/lib/errors';
import { addDays, fmtDate, useHms } from '@/lib/hms';
import { useT } from '@/lib/i18n';

/** Monday of the week containing an ISO date. */
function weekStart(iso: string): string {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((day + 6) % 7));
}

/** Weekly duty roster: everyone sees it; owners/admins add, remove and copy last week's shifts. */
export default function RosterScreen() {
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const { clinicId, today, can } = useHms();
  const [start, setStart] = useState(weekStart(today));
  const end = addDays(start, 6);
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const roster = useQuery({
    queryKey: ['roster', clinicId, start],
    enabled: !!clinicId,
    queryFn: () => api.listShifts(clinicId, start, end),
  });
  const wards = useQuery({
    queryKey: ['bed-board', clinicId],
    enabled: !!clinicId && can('setup'),
    queryFn: () => api.getBedBoard(clinicId),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['roster'] });
  const r = roster.data;
  const nameOf = (id: string) => r?.staff.find((s) => s.profile_id === id)?.name ?? '—';
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const myId = me?.profile.id;

  const copyLastWeek = async () => {
    setBusy(true);
    setError(null);
    try {
      const prev = await api.listShifts(clinicId, addDays(start, -7), addDays(start, -1));
      for (const s of prev.shifts) {
        await api.saveShift(clinicId, {
          profile_id: s.profile_id,
          shift_date: addDays(s.shift_date, 7),
          shift: s.shift,
          ward_id: s.ward_id ?? undefined,
          note: s.note ?? undefined,
        });
      }
      setNotice(t('roster.copied', { count: prev.shifts.length }));
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={maxDeskWidth}>
      <Stack.Screen options={{ title: t('roster.title') }} />
      {notice ? <Banner tone="success">{notice}</Banner> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Row>
        <LinkButton label={t('roster.prevWeek')} onPress={() => setStart(addDays(start, -7))} />
        <AppText variant="heading">{`${fmtDate(start)} – ${fmtDate(end)}`}</AppText>
        <LinkButton label={t('roster.nextWeek')} onPress={() => setStart(addDays(start, 7))} />
        {can('setup') ? (
          <Button
            variant="secondary"
            label={t('roster.copyWeek')}
            loading={busy}
            onPress={copyLastWeek}
          />
        ) : null}
      </Row>
      {roster.isLoading ? <Loading /> : null}
      {roster.error ? <Banner tone="danger">{errorText(roster.error)}</Banner> : null}
      {r
        ? days.map((d) => {
            const shifts = r.shifts.filter((s) => s.shift_date === d);
            return (
              <Card key={d}>
                <Row>
                  <AppText
                    variant="heading"
                    style={{ flex: 1 }}
                    color={d === today ? 'primary' : 'text'}
                  >
                    {new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'short',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </AppText>
                  {can('setup') ? (
                    <LinkButton label={t('roster.add')} onPress={() => setAdding(d)} />
                  ) : null}
                </Row>
                {shifts.length === 0 ? (
                  <AppText color="textMuted">{t('roster.empty')}</AppText>
                ) : null}
                {SHIFT_KINDS.map((k) => {
                  const inShift = shifts.filter((s) => s.shift === k);
                  if (!inShift.length) return null;
                  return (
                    <View key={k} style={{ gap: 2 }}>
                      <AppText variant="label">{t(`roster.shift.${k}` as MessageKey)}</AppText>
                      {inShift.map((s) => (
                        <Row key={s.id}>
                          <AppText
                            style={{ flex: 1 }}
                            color={s.profile_id === myId ? 'primary' : 'text'}
                          >
                            {[
                              nameOf(s.profile_id),
                              t(
                                `role.${r.staff.find((x) => x.profile_id === s.profile_id)?.role ?? 'doctor'}` as MessageKey,
                              ),
                              s.ward,
                              s.note,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </AppText>
                          {can('setup') ? (
                            <LinkButton
                              label={t('hms.remove')}
                              onPress={() =>
                                void api
                                  .deleteShift(s.id)
                                  .then(refresh, (e) => setError(errorText(e)))
                              }
                            />
                          ) : null}
                        </Row>
                      ))}
                    </View>
                  );
                })}
              </Card>
            );
          })
        : null}
      <Sheet
        visible={!!adding}
        onClose={() => setAdding(null)}
        title={`${t('roster.add')} · ${fmtDate(adding)}`}
      >
        {adding && r ? (
          <ShiftForm
            key={adding}
            date={adding}
            staff={r.staff}
            wards={(wards.data ?? [])
              .filter((w) => w.is_active)
              .map((w) => ({ id: w.id, name: w.name }))}
            onSaved={() => {
              setAdding(null);
              void refresh();
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function ShiftForm({
  date,
  staff,
  wards,
  onSaved,
}: {
  date: string;
  staff: Roster['staff'];
  wards: { id: string; name: string }[];
  onSaved: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { clinicId } = useHms();
  const [people, setPeople] = useState<string[]>([]);
  const [shift, setShift] = useState<ShiftKind>('morning');
  const [ward, setWard] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const p of people) {
        await api.saveShift(clinicId, {
          profile_id: p,
          shift_date: date,
          shift,
          ward_id: ward || undefined,
          note: note.trim() || undefined,
        });
      }
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <ChipGroup
        label={t('roster.staff')}
        options={staff.map((s) => ({
          value: s.profile_id,
          label: `${s.name ?? '—'} (${t(`role.${s.role}` as MessageKey)})`,
        }))}
        selected={people}
        onToggle={(id) =>
          setPeople((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
        }
      />
      <ChipGroup
        label={t('roster.shift')}
        options={SHIFT_KINDS.map((k) => ({
          value: k,
          label: t(`roster.shift.${k}` as MessageKey),
        }))}
        selected={[shift]}
        onToggle={setShift}
      />
      {wards.length ? (
        <ChipGroup
          label={t('roster.ward')}
          options={wards.map((w) => ({ value: w.id, label: w.name }))}
          selected={ward ? [ward] : []}
          onToggle={(id) => setWard((w) => (w === id ? '' : id))}
        />
      ) : null}
      <TextField label={t('roster.note')} value={note} onChangeText={setNote} maxLength={200} />
      <Button label={t('hms.save')} onPress={save} loading={busy} disabled={people.length === 0} />
    </>
  );
}
