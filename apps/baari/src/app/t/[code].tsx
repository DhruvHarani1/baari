import { Stack, useLocalSearchParams } from 'expo-router';
import { peopleAhead } from '@baari/core';
import { AppText, Screen } from '@baari/ui';
import { LanguageToggle } from '@/components/language-toggle';
import { LiveTokenCard } from '@/components/live-token-card';
import { PreviewBanner } from '@/components/preview-banner';
import { DEMO_CLINIC, demoQueue } from '@/lib/demo';
import { useT } from '@/lib/i18n';

/**
 * Public tracking page: baari.in/t/{code}. No login. Shows no patient names (docs/PLAN.md §8.2).
 * Phase 0: sample data. Phase 3: get_public_token_status(code) + realtime.
 */
export default function TrackToken() {
  const t = useT();
  const { code } = useLocalSearchParams<{ code: string }>();
  const tokens = demoQueue();
  const mine = tokens.find((tok) => tok.tokenNo === 20)!;

  return (
    <Screen>
      <Stack.Screen options={{ title: t('token.trackTitle') }} />
      <LanguageToggle />
      <PreviewBanner />
      <LiveTokenCard
        {...DEMO_CLINIC}
        nowServing={15}
        myTokenNo={mine.tokenNo}
        ahead={peopleAhead(tokens, mine)}
      />
      <AppText variant="caption" color="textMuted" align="center">
        {code}
      </AppText>
    </Screen>
  );
}
