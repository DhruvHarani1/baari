import { useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toBaariError } from '@baari/api';
import { AppText, Banner, colors, Screen } from '@baari/ui';
import { AuthProvider } from '@/lib/auth';
import { configError } from '@/lib/backend';
import { LanguageProvider, useT } from '@/lib/i18n';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // Retry network trouble, not permission or validation errors.
        retry: (count, error) => count < 3 && toBaariError(error).code === 'network',
      },
    },
  });
}

function RootStack() {
  const t = useT();
  if (configError) {
    return (
      <Screen>
        <AppText variant="title">{t('app.name')}</AppText>
        <Banner tone="danger">{t('config.missing')}</Banner>
      </Screen>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        title: t('app.name'),
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
      <Stack.Screen name="(clinic)" options={{ headerShown: false }} />
      <Stack.Screen name="(patient)" options={{ headerShown: false }} />
      <Stack.Screen name="display/[code]" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootStack />
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
