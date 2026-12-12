import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, Profile } from '@/lib/api';
import { sendPasswordReset, signOutWithConfirm } from '@/lib/auth';
import EditProfileModal from '@/components/EditProfileModal';
import {
  Avatar,
  Banner,
  Card,
  ListGroup,
  ListRow,
  PageHeader,
  Screen,
  SectionHeader,
  StatusPill,
  Type,
} from '@/components/ui/kit';

export default function SuperAdminMoreScreen() {
  const { theme, themeMode, toggleTheme } = useAppTheme();
  const [me, setMe] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Api.me().then((p) => { if (active) setMe(p); }).catch(() => {});
      return () => { active = false; };
    }, []),
  );

  const changePassword = async () => {
    if (!me?.email) return;
    try {
      await sendPasswordReset(me.email);
      setNotice({ tone: 'accent', text: `Reset link sent to ${me.email}.` });
    } catch (e) {
      setNotice({ tone: 'danger', text: (e as Error).message });
    }
  };

  return (
    <Screen>
      <PageHeader title="More" />

      <Card style={styles.profile} onPress={() => setEditing(true)}>
        <Avatar name={me?.full_name || me?.email} size={52} accent />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[Type.title3, { color: theme.text }]} numberOfLines={1}>
            {me?.full_name || 'Super admin'}
          </Text>
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]} numberOfLines={1}>
            {me?.email ?? ''}
          </Text>
        </View>
        <StatusPill label="Super admin" tone="accent" />
      </Card>

      {notice ? (
        <Banner tone={notice.tone} icon={notice.tone === 'accent' ? 'mail-outline' : 'alert-circle'}
          title={notice.text} onPress={() => setNotice(null)} />
      ) : null}

      <SectionHeader title="Account" />
      <ListGroup style={{ marginBottom: 18 }}>
        <ListRow icon="person-outline" iconTone="accent" title="Personal details" subtitle="Name, phone"
          onPress={() => setEditing(true)} />
        <ListRow icon="key-outline" iconTone="accent" title="Change password" subtitle="We’ll email you a reset link"
          onPress={changePassword} />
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

      <EditProfileModal visible={editing} profile={me} onClose={() => setEditing(false)} onSaved={setMe} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
});
