import { useState } from 'react';
import { router } from 'expo-router';
import { peopleAhead } from '@baari/core';
import { AppText, Button, Screen } from '@baari/ui';
import { LiveTokenCard } from '@/components/live-token-card';
import { PreviewBanner } from '@/components/preview-banner';
import { DEMO_CLINIC, demoQueue } from '@/lib/demo';
import { useT } from '@/lib/i18n';

export default function PatientHome() {
  const t = useT();
  const [arrived, setArrived] = useState(false);
  // Phase 0 preview: token #20 in the sample queue.
  const tokens = demoQueue();
  const mine = tokens.find((tok) => tok.tokenNo === 20)!;

  return (
    <Screen>
      <AppText variant="title">{t('patient.home.title')}</AppText>
      <PreviewBanner />
      <LiveTokenCard
        {...DEMO_CLINIC}
        nowServing={15}
        myTokenNo={mine.tokenNo}
        ahead={peopleAhead(tokens, mine)}
        arrived={arrived}
        onArrive={() => setArrived(true)}
      />
      <Button
        label={t('token.trackTitle')}
        variant="ghost"
        onPress={() => router.push('/t/DEMO20')}
      />
      <Button label={t('patient.home.scan')} variant="secondary" />
      <Button
        label={t('mode.switchToClinic')}
        variant="ghost"
        onPress={() => router.push('/queue')}
      />
    </Screen>
  );
}
