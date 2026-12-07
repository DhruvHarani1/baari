import { Redirect } from 'expo-router';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { peekReturnTo } from '@/lib/return-to';

/** Decides where a user lands: login → name → the page they came from, or their last mode. */
export default function Index() {
  const { ready, session, me, meLoading, mode } = useAuth();
  if (!ready || meLoading) return <Loading />;
  if (!session) return <Redirect href="/login" />;
  if (!me) return <Loading />;
  if (!me.profile.full_name) return <Redirect href="/welcome" />;
  // Came from a clinic QR / link before signing in: go back there.
  const back = peekReturnTo();
  if (back) return <Redirect href={back as never} />;
  const effectiveMode = mode ?? (me.memberships.length > 0 ? 'clinic' : 'patient');
  if (effectiveMode === 'clinic') return <Redirect href="/hospital" />;
  return <Redirect href="/home" />;
}
