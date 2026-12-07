import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { MyTokenView } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  ListRow,
  Screen,
  SectionTitle,
  TextField,
  spacing,
} from '@baari/ui';
import { Loading } from '@/components/loading';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { pathFromInput } from '@/lib/links';
import { isLive, useMyTokens } from '@/lib/my-tokens';

export default function PatientHome() {
  const t = useT();
  const { me } = useAuth();
  const tokens = useMyTokens();
  const [code, setCode] = useState('');
  const target = pathFromInput(code);

  if (tokens.isLoading) return <Loading />;
  const all = tokens.data ?? [];
  const live = all.filter(isLive);
  const recentClinics = [
    ...new Map(all.map((tok) => [tok.clinic_slug, tok.clinic_name])).entries(),
  ];

  return (
    <Screen>
      {live.length === 0 ? <Banner tone="info">{t('patient.home.empty')}</Banner> : null}
      {live.map((tok) => (
        <TokenSummary key={tok.token_id} token={tok} />
      ))}

      <SectionTitle>{t('patient.home.openClinic')}</SectionTitle>
      <AppText color="textMuted">{t('patient.home.scanHint')}</AppText>
      <TextField
        label={t('patient.home.clinicCode')}
        value={code}
        onChangeText={setCode}
        autoComplete="off"
        onSubmitEditing={() => target && router.push(target as never)}
      />
      <Button
        label={t('patient.home.open')}
        variant="secondary"
        disabled={!target}
        onPress={() => target && router.push(target as never)}
      />

      {recentClinics.length > 0 ? (
        <>
          <SectionTitle>{t('patient.home.recent')}</SectionTitle>
          {recentClinics.map(([slug, name]) => (
            <ListRow
              key={slug}
              title={name}
              onPress={() => router.push({ pathname: '/c/[slug]', params: { slug } })}
            />
          ))}
        </>
      ) : null}

      <View style={styles.links}>
        <ListRow title={t('patient.home.visits')} onPress={() => router.push('/visits')} />
        <ListRow title={t('patient.home.family')} onPress={() => router.push('/family')} />
        <ListRow title={t('patientSettings.title')} onPress={() => router.push('/me')} />
        {me && me.memberships.length > 0 ? (
          <ListRow title={t('mode.switchToClinic')} onPress={() => router.replace('/hospital')} />
        ) : null}
      </View>
    </Screen>
  );
}

function TokenSummary({ token }: { token: MyTokenView }) {
  const t = useT();
  const turn = token.status === 'called';
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="heading">{token.clinic_name}</AppText>
          <AppText color="textMuted">
            {token.doctor_name} · {token.session_name}
          </AppText>
          {token.person_name ? (
            <AppText color="textMuted">{t('token.forPerson', { name: token.person_name })}</AppText>
          ) : null}
        </View>
        <AppText variant="display" color="primary">
          {token.token_no}
        </AppText>
      </View>
      <View style={styles.row}>
        {turn ? (
          <Badge tone="success" label={t('token.yourTurn')} />
        ) : (
          <>
            <Badge
              tone={token.ahead !== null && token.ahead <= 3 ? 'warning' : 'neutral'}
              label={t('token.aheadCount', { count: token.ahead ?? 0 })}
            />
            <Badge label={t(`status.${token.status}` as MessageKey)} />
          </>
        )}
      </View>
      <Button
        label={t('token.trackTitle')}
        onPress={() => router.push({ pathname: '/token/[id]', params: { id: token.token_id } })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1 },
  links: { gap: spacing.xs },
});
