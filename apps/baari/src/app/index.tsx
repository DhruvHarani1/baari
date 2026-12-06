import { Redirect } from 'expo-router';

// TODO(phase 2): send signed-in users to their last mode instead.
export default function Index() {
  return <Redirect href="/login" />;
}
