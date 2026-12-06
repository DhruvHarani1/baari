import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { translate } from '@baari/i18n';
import { api } from './backend';
import { useLanguage } from './i18n';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let registeredToken: string | null = null;

function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId;
}

async function register(language: 'en' | 'hi'): Promise<void> {
  // Push needs a real phone and an EAS project (created once the Expo account is connected).
  const projectId = easProjectId();
  if (!Device.isDevice || !projectId) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('queue', {
      name: translate(language, 'push.channelName'),
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      sound: 'default',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api.registerDevice(Platform.OS === 'ios' ? 'ios' : 'android', data);
  registeredToken = data;
}

/** Registers this phone for queue notifications and opens the token when one is tapped. */
export function usePushSetup(enabled: boolean): void {
  const { language } = useLanguage();
  useEffect(() => {
    if (!enabled) return;
    register(language).catch(() => {
      // Push is best-effort; the live screen still updates and polls.
    });
  }, [enabled, language]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const tokenId = response.notification.request.content.data?.token_id;
      if (typeof tokenId === 'string')
        router.push({ pathname: '/token/[id]', params: { id: tokenId } });
    });
    return () => sub.remove();
  }, []);
}

/** On sign-out: stop sending this account's notifications to this phone. */
export async function unregisterPush(): Promise<void> {
  if (!registeredToken) return;
  try {
    await api.unregisterDevice(registeredToken);
  } finally {
    registeredToken = null;
  }
}
