import { View, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Card, IconWell, Screen, TopBar, Type, type IconName } from '@/components/ui/kit';

const ROLES: { id: 'member' | 'owner'; icon: IconName; title: string; body: string; points: string[] }[] = [
  {
    id: 'member',
    icon: 'person-outline',
    title: 'I train at a gym',
    body: 'Track check-ins, streaks and your membership.',
    points: ['QR check-in', 'Renew your plan', 'Gym calendar'],
  },
  {
    id: 'owner',
    icon: 'business-outline',
    title: 'I run a gym',
    body: 'Manage members, plans, renewals and classes.',
    points: ['Member list', 'Plans & offers', 'Payments'],
  },
];

export default function ChooseRoleScreen() {
  const { theme } = useAppTheme();
  const { intent } = useLocalSearchParams<{ intent?: string }>();
  const signingUp = intent === 'signup';

  // Reached from "Get started" (intent=signup) or after signing out / an
  // expired session (no intent). New users go to register, others to login.
  const pick = (role: string) => {
    router.push({
      pathname: signingUp ? '/(auth)/register' : '/(auth)/login',
      params: { role },
    });
  };

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <TopBar backTo="/" />

      <Text style={[Type.title1, { color: theme.text }]}>How will you use GymSync?</Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 8, marginBottom: 24 }]}>
        {signingUp ? 'Pick one to create your account.' : 'Pick one to sign in.'}
      </Text>

      {ROLES.map((r) => (
        <Card key={r.id} onPress={() => pick(r.id)} style={styles.role}>
          <View style={styles.roleTop}>
            <IconWell name={r.icon} accent size={46} />
            <View style={{ flex: 1 }}>
              <Text style={[Type.title3, { color: theme.text }]}>{r.title}</Text>
              <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>{r.body}</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={theme.primary} />
          </View>
          <View style={styles.points}>
            {r.points.map((p) => (
              <View key={p} style={[styles.point, { backgroundColor: theme.elevated }]}>
                <Ionicons name="checkmark" size={12} color={theme.primary} />
                <Text style={[Type.micro, { color: theme.text }]}>{p}</Text>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  role: { marginBottom: 12, padding: 18 },
  roleTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  points: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  point: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
  },
});
