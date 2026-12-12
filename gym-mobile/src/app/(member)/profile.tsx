import { useCallback, useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, Attendance, Gym, MembershipRow, Profile } from '@/lib/api';
import { sendPasswordReset, signOutWithConfirm } from '@/lib/auth';
import { mapsUrl } from '@/lib/location';
import EditProfileModal from '@/components/EditProfileModal';
import {
  Avatar,
  Banner,
  Card,
  IconButton,
  ListGroup,
  ListRow,
  PageHeader,
  Row,
  Screen,
  SectionHeader,
  StatTile,
  Type,
} from '@/components/ui/kit';

const DAY = 86400000;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function MemberProfileScreen() {
  const { theme, themeMode, toggleTheme } = useAppTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [history, setHistory] = useState<Attendance[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const p = await Api.me().catch(() => null);
        const [g, a, m] = await Promise.all([
          p?.gym_id ? Api.getGym(p.gym_id).catch(() => null) : Promise.resolve(null),
          Api.myAttendance(200).catch(() => [] as Attendance[]),
          Api.myMemberships().catch(() => [] as MembershipRow[]),
        ]);
        if (!active) return;
        setProfile(p);
        setGym(g);
        setHistory(a ?? []);
        setMemberships(m ?? []);
      })();
      return () => { active = false; };
    }, []),
  );

  const stats = useMemo(() => {
    const days = new Set(history.map((h) => dayKey(new Date(h.checked_in_at))));
    let streak = 0;
    const c = new Date();
    c.setHours(0, 0, 0, 0);
    if (!days.has(dayKey(c))) c.setDate(c.getDate() - 1);
    while (days.has(dayKey(c))) { streak += 1; c.setDate(c.getDate() - 1); }
    const now = new Date();
    const month = new Set(
      history
        .map((h) => new Date(h.checked_in_at))
        .filter((d) => d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth())
        .map(dayKey),
    ).size;
    return { streak, month };
  }, [history]);

  const plan = useMemo(() => {
    const now = Date.now();
    const a = memberships
      .filter((m) => m.status === 'active' && new Date(`${m.end_date}T23:59:59`).getTime() >= now)
      .sort((x, y) => y.end_date.localeCompare(x.end_date))[0];
    return a
      ? { name: a.plan_name ?? 'Membership', days: Math.ceil((new Date(`${a.end_date}T23:59:59`).getTime() - now) / DAY) }
      : null;
  }, [memberships]);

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
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : '—';

  return (
    <Screen>
      <PageHeader
        title="Profile"
        right={<IconButton icon="create-outline" onPress={() => setEditing(true)} accessibilityLabel="Edit profile" />}
      />

      <Card style={styles.hero}>
        <Avatar name={profile?.full_name || profile?.email} size={64} accent />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[Type.title2, { color: theme.text }]} numberOfLines={1}>
            {profile?.full_name || 'Member'}
          </Text>
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]} numberOfLines={1}>
            {profile?.email ?? ''}
          </Text>
          <Text style={[Type.micro, { color: theme.primary, marginTop: 6 }]} numberOfLines={1}>
            MEMBER{gym?.name ? ` · ${gym.name.toUpperCase()}` : ''}
          </Text>
        </View>
      </Card>

      {notice ? (
        <Banner tone={notice.tone} icon={notice.tone === 'accent' ? 'mail-outline' : 'alert-circle'}
          title={notice.text} onPress={() => setNotice(null)} />
      ) : null}

      <Row style={{ marginBottom: 18 }}>
        <StatTile icon="flame-outline" value={stats.streak} label="Day streak" />
        <StatTile icon="calendar-outline" value={stats.month} label="Visits this month" />
      </Row>

      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow
          icon="card-outline"
          iconTone={plan ? (plan.days <= 10 ? 'warning' : 'accent') : 'neutral'}
          title={plan ? plan.name : 'No active plan'}
          subtitle={plan ? `${plan.days} day${plan.days === 1 ? '' : 's'} left` : 'Tap to choose a plan'}
          onPress={() => router.push('/(member)/membership' as any)}
        />
        <ListRow icon="time-outline" title="Attendance history" subtitle={`Member since ${since}`}
          onPress={() => router.push('/(member)/attendance' as any)} />
      </ListGroup>

      {gym ? (
        <>
          <SectionHeader title="Your gym" />
          <ListGroup style={{ marginBottom: 18 }}>
            <ListRow
              icon="business-outline"
              iconTone="accent"
              title={gym.name}
              subtitle={gym.address || 'No address added'}
              onPress={gym.latitude != null && gym.longitude != null
                ? () => Linking.openURL(mapsUrl(gym.latitude!, gym.longitude!)).catch(() => {})
                : undefined}
            />
            {gym.phone ? (
              <ListRow icon="call-outline" title="Call the gym" subtitle={gym.phone}
                onPress={() => Linking.openURL(`tel:${gym.phone}`).catch(() => {})} />
            ) : null}
            {gym.email ? (
              <ListRow icon="mail-outline" title="Email the gym" subtitle={gym.email}
                onPress={() => Linking.openURL(`mailto:${gym.email}`).catch(() => {})} />
            ) : null}
          </ListGroup>
        </>
      ) : null}

      <SectionHeader title="Account" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow icon="person-outline" title="Personal details" subtitle="Name, phone, gender"
          onPress={() => setEditing(true)} />
        <ListRow icon="key-outline" title="Change password" subtitle="We’ll email you a reset link"
          onPress={changePassword} />
        <ListRow
          icon={themeMode === 'dark' ? 'moon-outline' : 'sunny-outline'}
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

      <EditProfileModal visible={editing} profile={profile} onClose={() => setEditing(false)} onSaved={setProfile} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14, padding: 18 },
});
