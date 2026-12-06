import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@baari/ui';
import { LanguageProvider, useT } from '@/lib/i18n';

function RootStack() {
  const t = useT();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        title: t('app.name'),
      }}
    >
      <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
      <Stack.Screen name="display/[code]" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <LanguageProvider>
      <StatusBar style="dark" />
      <RootStack />
    </LanguageProvider>
  );
}
