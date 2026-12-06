import { Linking, Platform } from 'react-native';

/** Opens an external page (payment) without leaving the app's own tab on web. */
export function openExternal(url: string): void {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else void Linking.openURL(url);
}
