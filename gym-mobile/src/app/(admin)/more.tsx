import { useCallback, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, AppSubscription, Gym, Profile } from '@/lib/api';
import { signOutWithConfirm } from '@/lib/auth';
import {
  Avatar,
  Card,
  ListGroup,
  ListRow,
  PageHeader,
  Screen,
  SectionHeader,
  Type,
} from '@/components/ui/kit';

export default function OwnerMoreScreen() {
  const { theme, themeMode, toggleTheme } = useAppTheme();
  const [me, setMe] = useState<Profile | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [sub, setSub] = useState<AppSubscription | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const p = await Api.me().catch(() => null);
        const [g, s] = await Promise.all([
          p?.gym_id ? Api.getGym(p.gym_id).catch(() => null) : Promise.resolve(null),
          Api.getMyAppSubscription().catch(() => null),
        ]);
        if (!active) return;
        setMe(p);
        setGym(g);
        setSub(s);
      })();
      return () => { active = false; };
    }, []),
  );

  const go = (path: string) => () => router.push(path as any);
  const days = sub?.days_remaining;

  return (
    <Screen>
      <PageHeader title="More" />

      <Card onPress={go('/(admin)/profile')} style={styles.profile}>
        <Avatar name={me?.full_name || me?.email} size={52} accent />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[Type.title3, { color: theme.text }]} numberOfLines={1}>
            {me?.full_name || 'Gym owner'}
          </Text>
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]} numberOfLines={1}>
            Owner · {gym?.name ?? '—'}
          </Text>
        </View>
        <Text style={[Type.micro, { color: theme.primary }]}>VIEW</Text>
      </Card>

      <SectionHeader title="Your gym" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow icon="pricetags-outline" iconTone="accent" title="Membership plans"
          subtitle="Regular plans and festive offers" onPress={go('/(admin-pages)/plans')} />
        <ListRow icon="refresh-outline" iconTone="accent" title="Renewals"
          subtitle="Who renewed, who’s lapsing" onPress={go('/(admin-pages)/renewals')} />
        <ListRow icon="calendar-outline" iconTone="accent" title="Calendar"
          subtitle="Closures and public holidays" onPress={go('/(admin-pages)/calendar')} />
        <ListRow icon="notifications-outline" iconTone="accent" title="Notifications"
          onPress={go('/(admin-pages)/notifications')} />
      </ListGroup>

      <SectionHeader title="Account" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow
          icon="card-outline"
          iconTone={days != null && days <= 7 ? 'warning' : 'accent'}
          title="GymSync subscription"
          subtitle={sub?.pending_verification ? 'Payment being verified' : 'Days left and renewal'}
          value={days != null ? `${days}d` : undefined}
          valueColor={days != null && days <= 7 ? theme.warning : undefined}
          onPress={go('/(admin-pages)/subscription')}
        />
        <ListRow icon="business-outline" iconTone="accent" title="Gym settings"
          subtitle="Details, join code, location" onPress={go('/(admin-pages)/customization')} />
        <ListRow
          icon={themeMode === 'dark' ? 'moon-outline' : 'sunny-outline'}
          iconTone="accent"
          title="Appearance"
          subtitle={themeMode === 'dark' ? 'Dark' : 'Light'}
          onPress={toggleTheme}
          chevron={false}
          right={<Text style={[Type.micro, { color: theme.primary }]}>SWITCH</Text>}
        />
      </ListGroup>

      <ListGroup>
        <ListRow icon="log-out-outline" title="Sign out" destructive onPress={signOutWithConfirm} />
      </ListGroup>

      <Text style={[Type.caption, { color: theme.secondaryText, textAlign: 'center', marginTop: 22 }]}>
        GymSync · v1.0.0
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22 },
});
