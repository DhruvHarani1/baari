import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toBaariError, type MemberRole, type Tables } from '@baari/api';
import { api, configError, supabase } from './backend';
import { unregisterPush } from './push';
import { loadPrefs, savePrefs } from './prefs';

export interface MembershipClinic {
  id: string;
  name: string;
  city: string | null;
  timezone: string;
  slug: string;
}

export interface Membership {
  id: string;
  role: MemberRole;
  organization: {
    id: string;
    name: string;
    status: Tables<'organizations'>['status'];
    clinics: MembershipClinic[];
  };
}

/** Where the sign-in code goes: an email (current) or an Indian mobile in E.164 (after DLT). */
export type OtpTarget = { email: string } | { phone: string };

export interface Me {
  profile: Tables<'profiles'>;
  people: Tables<'patient_people'>[];
  memberships: Membership[];
}

interface AuthContextValue {
  /** False until the stored session has been read. */
  ready: boolean;
  session: Session | null;
  me: Me | null;
  meLoading: boolean;
  refreshMe: () => Promise<void>;
  sendOtp: (target: OtpTarget) => Promise<void>;
  verifyOtp: (target: OtpTarget, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Last chosen mode; null until the user picks one (staff then default to clinic). */
  mode: 'patient' | 'clinic' | null;
  setMode: (mode: 'patient' | 'clinic') => void;
  /** Clinic chosen in clinic mode (users can work at more than one). */
  activeClinic:
    (MembershipClinic & { organizationId: string; role: MemberRole; orgStatus: string }) | null;
  setActiveClinicId: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(userId: string): Promise<Me> {
  const [profile, people, memberships] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('patient_people').select('*').is('deleted_at', null).order('created_at'),
    supabase
      .from('memberships')
      .select(
        'id, role, organization:organizations(id, name, status, clinics(id, name, city, timezone, slug))',
      )
      .eq('profile_id', userId)
      .eq('status', 'active'),
  ]);
  for (const r of [profile, people, memberships]) if (r.error) throw toBaariError(r.error);
  return {
    profile: profile.data!,
    people: people.data ?? [],
    memberships: (memberships.data ?? []) as unknown as Membership[],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(!!configError);
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setModeState] = useState<'patient' | 'clinic' | null>(null);
  const [clinicId, setClinicId] = useState<string | undefined>();

  useEffect(() => {
    if (configError) return;
    void loadPrefs().then((p) => {
      if (p.mode) setModeState(p.mode);
      if (p.clinicId) setClinicId(p.clinicId);
    });
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const meQuery = useQuery({
    queryKey: ['me', userId],
    queryFn: () => fetchMe(userId!),
    enabled: !!userId,
  });

  const refreshMe = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [queryClient]);

  const sendOtp = useCallback(async (target: OtpTarget) => {
    const { error } = await supabase.auth.signInWithOtp(
      'email' in target ? { email: target.email, options: { shouldCreateUser: true } } : target,
    );
    if (error) throw toBaariError(error);
  }, []);

  const verifyOtp = useCallback(
    async (target: OtpTarget, code: string) => {
      const { error } = await supabase.auth.verifyOtp(
        'email' in target
          ? { email: target.email, token: code, type: 'email' }
          : { phone: target.phone, token: code, type: 'sms' },
      );
      if (error) throw toBaariError(error);
      // Staff invited by email or phone become members on first sign-in.
      await api.acceptMyInvites().catch(() => 0);
      await refreshMe();
    },
    [refreshMe],
  );

  const signOut = useCallback(async () => {
    await unregisterPush().catch(() => {});
    await supabase.auth.signOut();
    queryClient.clear();
  }, [queryClient]);

  const setMode = useCallback((m: 'patient' | 'clinic') => {
    setModeState(m);
    void savePrefs({ mode: m });
  }, []);

  const setActiveClinicId = useCallback((id: string) => {
    setClinicId(id);
    void savePrefs({ clinicId: id });
  }, []);

  const me = meQuery.data ?? null;
  const activeClinic = useMemo(() => {
    const all = (me?.memberships ?? []).flatMap((m) =>
      m.organization.clinics.map((c) => ({
        ...c,
        organizationId: m.organization.id,
        role: m.role,
        orgStatus: m.organization.status,
      })),
    );
    return all.find((c) => c.id === clinicId) ?? all[0] ?? null;
  }, [me, clinicId]);

  const value: AuthContextValue = {
    ready,
    session,
    me,
    meLoading: !!userId && meQuery.isLoading,
    refreshMe,
    sendOtp,
    verifyOtp,
    signOut,
    mode,
    setMode,
    activeClinic,
    setActiveClinicId,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
