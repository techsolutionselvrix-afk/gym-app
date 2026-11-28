import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Profile } from '@/lib/api';
import { signOutWithConfirm } from '@/lib/auth';

type Mode = 'join' | 'create';

export default function OnboardingScreen() {
  const { theme } = useAppTheme();
  const { role } = useLocalSearchParams<{ role?: string }>();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<Mode>(role === 'owner' ? 'create' : 'join');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [gymName, setGymName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    let active = true;
    Api.me()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        if (p.gym_id) {
          router.replace(
            (p.role === 'admin' ? '/(admin)/dashboard' : '/(member)/dashboard') as any,
          );
          return;
        }
        if (p.role === 'super_admin') {
          router.replace('/(super-admin)/dashboard' as any);
          return;
        }
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace('/choose-role');
      });
    return () => { active = false; };
  }, []);

  const finish = (p: Profile) => {
    router.replace((p.role === 'admin' ? '/(admin)/dashboard' : '/(member)/dashboard') as any);
  };

  const join = async () => {
    setError(null);
    const c = code.trim().toUpperCase();
    if (c.length < 4) {
      setError('Enter the code your gym gave you.');
      return;
    }
    setSubmitting(true);
    try {
      finish(await Api.joinGym(c));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const create = async () => {
    setError(null);
    if (gymName.trim().length < 2) {
      setError('Enter your gym name.');
      return;
    }
    setSubmitting(true);
    try {
      finish(await Api.setupOwner({
        gym_name: gymName.trim(),
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
      }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  const input = {
    color: theme.text,
    borderColor: theme.border,
    backgroundColor: theme.inputBackground,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.iconCircle, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="barbell-outline" size={30} color={theme.primary} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>One last step</Text>
          <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
            Hi {profile?.full_name?.split(' ')[0] || 'there'} — your account isn't linked to a gym yet.
          </Text>

          <View style={[styles.tabs, { borderColor: theme.border }]}>
            {(['join', 'create'] as Mode[]).map((m) => {
              const on = mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => { setMode(m); setError(null); }}
                  style={[styles.tab, on && { backgroundColor: theme.primary }]}
                >
                  <Text style={{ color: on ? theme.background : theme.text, fontWeight: '700', fontSize: 13 }}>
                    {m === 'join' ? 'Join a gym' : 'I own a gym'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'join' ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.hint, { color: theme.secondaryText }]}>
                Ask your gym for their 6-character join code. You'll find it on their notice board
                or from the front desk.
              </Text>
              <Text style={[styles.label, { color: theme.text }]}>Join code</Text>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.toUpperCase())}
                placeholder="ABC123"
                placeholderTextColor={theme.secondaryText}
                autoCapitalize="characters"
                maxLength={12}
                style={[styles.input, styles.codeInput, input]}
              />
              <Pressable
                onPress={join}
                disabled={submitting}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, opacity: submitting ? 0.6 : 1 }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>
                  {submitting ? 'Joining…' : 'Join gym'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.hint, { color: theme.secondaryText }]}>
                Create your gym and you'll get a join code to share with your members.
              </Text>

              <Text style={[styles.label, { color: theme.text }]}>Gym name</Text>
              <TextInput
                value={gymName}
                onChangeText={setGymName}
                placeholder="e.g. Iron House Fitness"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, input]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Address (optional)</Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Street, city"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, input]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Phone (optional)</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+91…"
                placeholderTextColor={theme.secondaryText}
                keyboardType="phone-pad"
                style={[styles.input, input]}
              />

              <Pressable
                onPress={create}
                disabled={submitting}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, opacity: submitting ? 0.6 : 1 }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>
                  {submitting ? 'Creating…' : 'Create gym'}
                </Text>
              </Pressable>
            </View>
          )}

          {error && (
            <View style={[styles.errorBox, { borderColor: '#DC4545' }]}>
              <Text style={{ color: '#DC4545', fontSize: 13 }}>{error}</Text>
            </View>
          )}

          <Pressable onPress={signOutWithConfirm} style={{ marginTop: 22, alignSelf: 'center' }}>
            <Text style={{ color: theme.secondaryText, fontSize: 13 }}>Sign out</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, paddingTop: 36, maxWidth: 520, width: '100%', alignSelf: 'center' },
  iconCircle: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  tabs: {
    flexDirection: 'row', gap: 6, padding: 5, borderRadius: 13, borderWidth: 1, marginTop: 24,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  card: { borderRadius: 16, borderWidth: 1, padding: 20, marginTop: 16 },
  hint: { fontSize: 12, lineHeight: 18, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  input: { height: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  codeInput: { fontSize: 20, fontWeight: '800', letterSpacing: 6, textAlign: 'center' },
  primaryBtn: {
    marginTop: 20, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
  },
  errorBox: {
    marginTop: 14, padding: 12, borderRadius: 10, borderWidth: 1,
    backgroundColor: 'rgba(220,69,69,0.08)',
  },
});
