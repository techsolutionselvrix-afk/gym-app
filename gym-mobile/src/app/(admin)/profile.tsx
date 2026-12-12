import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, Gym, Profile } from '@/lib/api';
import { sendPasswordReset, signOutWithConfirm } from '@/lib/auth';
import EditProfileModal from '@/components/EditProfileModal';
import {
  Avatar,
  Banner,
  Card,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  StatusPill,
  TopBar,
  Type,
} from '@/components/ui/kit';

const prettyGender = (g?: string | null) => {
  if (!g) return 'Not set';
  if (g === 'prefer_not_to_say') return 'Prefer not to say';
  return g.charAt(0).toUpperCase() + g.slice(1);
};

export default function OwnerProfileScreen() {
  const { theme } = useAppTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Api.me().then((p) => {
        if (!active) return;
        setProfile(p);
        if (p.gym_id) Api.getGym(p.gym_id).then((g) => { if (active) setGym(g); }).catch(() => {});
      }).catch(() => {});
      return () => { active = false; };
    }, []),
  );

  const changePassword = async () => {
    if (!profile?.email) return;
    try {
      await sendPasswordReset(profile.email);
      setNotice({ tone: 'accent', text: `Reset link sent to ${profile.email}.` });
    } catch (e) {
      setNotice({ tone: 'danger', text: (e as Error).message });
    }
  };

  const since = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '—';

  return (
    <Screen>
      <TopBar
        title="Profile"
        backTo="/(admin)/more"
        right={<IconButton icon="create-outline" onPress={() => setEditing(true)} accessibilityLabel="Edit profile" />}
      />

      <Card style={styles.hero}>
        <Avatar name={profile?.full_name || profile?.email} size={76} accent />
        <Text style={[Type.title2, { color: theme.text, marginTop: 14 }]}>
          {profile?.full_name || 'Gym owner'}
        </Text>
        <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>{profile?.email ?? ''}</Text>
        <View style={{ marginTop: 12 }}>
          <StatusPill label="Gym owner" tone="accent" />
        </View>
      </Card>

      {notice ? (
        <Banner tone={notice.tone} icon={notice.tone === 'accent' ? 'mail-outline' : 'alert-circle'}
          title={notice.text} onPress={() => setNotice(null)} />
      ) : null}

      <SectionHeader title="Personal" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow icon="call-outline" title="Phone" subtitle={profile?.phone || 'Not added'} />
        <ListRow icon="person-outline" title="Gender" subtitle={prettyGender(profile?.gender)} />
        <ListRow icon="calendar-outline" title="Joined" subtitle={since} />
      </ListGroup>

      <SectionHeader title="Your gym" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow
          icon="business-outline"
          iconTone="accent"
          title={gym?.name ?? 'Not set up'}
          subtitle={gym?.address || 'No address yet'}
          right={gym ? <StatusPill label={gym.status} tone={gym.status === 'active' ? 'accent' : gym.status === 'trial' ? 'warning' : 'danger'} /> : undefined}
          onPress={() => router.push('/(admin-pages)/customization' as any)}
        />
      </ListGroup>

      <SectionHeader title="Security" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow icon="key-outline" title="Change password" subtitle="We’ll email you a reset link"
          onPress={changePassword} />
      </ListGroup>

      <ListGroup>
        <ListRow icon="log-out-outline" title="Sign out" destructive onPress={signOutWithConfirm} />
      </ListGroup>

      <EditProfileModal visible={editing} profile={profile} onClose={() => setEditing(false)} onSaved={setProfile} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: 26, marginBottom: 14 },
});
