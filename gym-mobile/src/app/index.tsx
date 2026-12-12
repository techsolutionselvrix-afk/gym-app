import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useResponsiveLayout } from '@/lib/layout';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { BrandMark, Button, Card, IconButton, IconWell, Screen, Type } from '@/components/ui/kit';

const FEATURES = [
  { icon: 'qr-code-outline', title: 'Check in with a scan', body: 'Members scan in; owners see who is on the floor.' },
  { icon: 'refresh-outline', title: 'Renewals that stack', body: 'Plans, festive offers and renewals with no lost days.' },
  { icon: 'calendar-outline', title: 'One shared calendar', body: 'Closures and public holidays, pushed to every member.' },
] as const;

export default function Landing() {
  const { theme, themeMode, toggleTheme } = useAppTheme();

  const { wide } = useResponsiveLayout();
  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1 }}>

      <View style={styles.top}>
        <View style={styles.brand}>
          <BrandMark size={36} />
          <Text style={[Type.title3, { color: theme.text }]}>GymSync</Text>
        </View>
        <IconButton
          icon={themeMode === 'dark' ? 'sunny-outline' : 'moon-outline'}
          onPress={toggleTheme}
          accessibilityLabel="Toggle theme"
        />
      </View>

      <View style={[styles.body, wide && styles.wideBody]}>
        <View style={wide && { flex: 1 }}>
          <View style={[styles.eyebrow, { backgroundColor: theme.primarySoft }]}>
            <View style={[styles.eyebrowDot, { backgroundColor: theme.primary }]} />
            <Text style={[Type.micro, { color: theme.primary }]}>FOR GYM OWNERS & MEMBERS</Text>
          </View>

          <Text style={[styles.headline, { color: theme.text }]}>
            Train harder.{'\n'}
            <Text style={{ color: theme.primary }}>Run smarter.</Text>
          </Text>
          <Text style={[Type.body, { color: theme.secondaryText, marginTop: 12 }]}>
            Memberships, check-ins, renewals and classes — everything your gym runs on, in one app.
          </Text>
        </View>
        <Card style={[{ marginTop: wide ? 0 : 26, paddingVertical: 6 }, wide && { flex: 1 }]}>
          {FEATURES.map((f, i) => (
            <View
              key={f.title}
              style={[
                styles.feature,
                i < FEATURES.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
              ]}
            >
              <IconWell name={f.icon} accent size={38} />
              <View style={{ flex: 1 }}>
                <Text style={[Type.callout, { color: theme.text }]}>{f.title}</Text>
                <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]}>{f.body}</Text>
              </View>
            </View>
          ))}
        </Card>
      </View>

      <View style={[styles.actions, wide && { flexDirection: 'row' }]}>
        <Button
          label="Get started"
          icon="arrow-forward"
          onPress={() => router.push({ pathname: '/choose-role', params: { intent: 'signup' } })}
        />
        <Button
          label="I already have an account"
          variant="secondary"
          onPress={() => router.push('/(auth)/login')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wideBody: { flexDirection: 'row', gap: 40, alignItems: 'center' },
  top: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 8,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  body: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  eyebrow: {
    flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.pill, marginBottom: 18,
  },
  eyebrowDot: { width: 6, height: 6, borderRadius: 3 },
  headline: { fontSize: 42, fontWeight: '900', letterSpacing: -1.6, lineHeight: 46 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13 },
  actions: { paddingBottom: 12, gap: 10 },
});
