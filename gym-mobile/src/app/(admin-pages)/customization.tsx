import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Gym, Profile } from '@/lib/api';

export default function CustomizationScreen() {
  const { theme, themeMode, toggleTheme } = useAppTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const me = await Api.me().catch(() => null);
    setProfile(me);
    if (me?.gym_id) {
      const g = await Api.getGym(me.gym_id).catch(() => null);
      if (g) {
        setGym(g);
        setName(g.name ?? '');
        setAddress(g.address ?? '');
        setPhone(g.phone ?? '');
        setEmail(g.email ?? '');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!gym) return;
    setError(null);
    if (name.trim().length < 2) {
      setError('Gym name must be at least 2 characters.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid contact email.');
      return;
    }
    setSaving(true);
    try {
      const updated = await Api.updateGym(gym.id, {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
      } as Partial<Gym>);
      setGym(updated);
      Alert.alert('Saved', 'Your gym details have been updated.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const copyCode = async () => {
    if (!gym?.join_code) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(gym.join_code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        Alert.alert('Join code', gym.join_code);
      }
    } catch {
      Alert.alert('Join code', gym.join_code);
    }
  };

  const inputStyle = {
    color: theme.text,
    borderColor: theme.border,
    backgroundColor: theme.inputBackground,
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={28} color={theme.text} />
        </Pressable>
        <Text style={[styles.title, { color: theme.text }]}>Customization</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && !gym && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center' }]}>
            <Ionicons name="business-outline" size={40} color={theme.secondaryText} />
            <Text style={{ color: theme.text, fontWeight: '700', marginTop: 10 }}>No gym attached</Text>
            <Text style={{ color: theme.secondaryText, fontSize: 12, textAlign: 'center', marginTop: 6 }}>
              Your account isn't linked to a gym yet.
            </Text>
          </View>
        )}

        {!loading && gym && (
          <>
            <Text style={[styles.section, { color: theme.text }]}>Member join code</Text>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.hint, { color: theme.secondaryText }]}>
                Share this with new members. They enter it once when they sign up to link
                their account to your gym.
              </Text>
              <View style={styles.codeRow}>
                <Text style={[styles.code, { color: theme.primary }]}>{gym.join_code ?? '—'}</Text>
                <Pressable
                  onPress={copyCode}
                  style={[styles.copyBtn, { borderColor: theme.border }]}
                  hitSlop={8}
                >
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copied ? '#16A34A' : theme.text}
                  />
                  <Text style={{ color: copied ? '#16A34A' : theme.text, fontSize: 12, fontWeight: '700' }}>
                    {copied ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <Text style={[styles.section, { color: theme.text }]}>Gym details</Text>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.label, { color: theme.text }]}>Gym name</Text>
              <TextInput
                value={name} onChangeText={setName}
                placeholder="Your gym name"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, inputStyle]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Address</Text>
              <TextInput
                value={address} onChangeText={setAddress}
                placeholder="Street, city"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, inputStyle]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Phone</Text>
              <TextInput
                value={phone} onChangeText={setPhone}
                placeholder="+91…"
                placeholderTextColor={theme.secondaryText}
                keyboardType="phone-pad"
                style={[styles.input, inputStyle]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Contact email</Text>
              <TextInput
                value={email} onChangeText={setEmail}
                placeholder="hello@yourgym.com"
                placeholderTextColor={theme.secondaryText}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, inputStyle]}
              />

              {error && (
                <View style={styles.errorBox}>
                  <Text style={{ color: '#DC4545', fontSize: 13 }}>{error}</Text>
                </View>
              )}

              <Pressable
                onPress={save}
                disabled={saving}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Text>
              </Pressable>
            </View>

            <Text style={[styles.section, { color: theme.text }]}>Appearance</Text>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Pressable onPress={toggleTheme} style={styles.themeRow}>
                <Ionicons
                  name={themeMode === 'dark' ? 'moon-outline' : 'sunny-outline'}
                  size={22}
                  color={theme.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>
                    {themeMode === 'dark' ? 'Dark mode' : 'Light mode'}
                  </Text>
                  <Text style={{ color: theme.secondaryText, fontSize: 12, marginTop: 2 }}>
                    Tap to switch
                  </Text>
                </View>
                <Ionicons name="swap-horizontal" size={20} color={theme.secondaryText} />
              </Pressable>
            </View>

            <Text style={[styles.section, { color: theme.text }]}>Status</Text>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.statusDot, {
                  backgroundColor: gym.status === 'active' ? '#16A34A'
                    : gym.status === 'trial' ? '#B45309' : '#DC4545',
                }]} />
                <Text style={{ color: theme.text, fontWeight: '700', textTransform: 'capitalize' }}>
                  {gym.status}
                </Text>
              </View>
              <Text style={{ color: theme.secondaryText, fontSize: 12, marginTop: 8 }}>
                Only a GymSync super admin can change your gym's status.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '800' },
  section: { fontSize: 14, fontWeight: '800', marginHorizontal: 20, marginTop: 18, marginBottom: 10 },
  card: {
    marginHorizontal: 20, borderRadius: 14, borderWidth: 1, padding: 16,
  },
  hint: { fontSize: 12, lineHeight: 18 },
  codeRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 14, gap: 12,
  },
  code: { fontSize: 28, fontWeight: '900', letterSpacing: 6 },
  copyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1,
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { height: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  errorBox: {
    marginTop: 14, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#DC4545',
    backgroundColor: 'rgba(220,69,69,0.08)',
  },
  primaryBtn: { marginTop: 20, paddingVertical: 13, borderRadius: 11, alignItems: 'center' },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
});
