import { Redirect } from 'expo-router';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';

/** Decides where a user lands: login → name → their last mode. */
export default function Index() {
  const { ready, session, me, meLoading, mode } = useAuth();
  if (!ready || meLoading) return <Loading />;
  if (!session) return <Redirect href="/login" />;
  if (!me) return <Loading />;
  if (!me.profile.full_name) return <Redirect href="/welcome" />;
  const effectiveMode = mode ?? (me.memberships.length > 0 ? 'clinic' : 'patient');
  if (effectiveMode === 'clinic') return <Redirect href="/queue" />;
  return <Redirect href="/home" />;
}
