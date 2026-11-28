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
import { router } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';

type Phase = 'checking' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordScreen() {
  const { theme } = useAppTheme();
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    // Supabase puts the recovery token in the URL and the client exchanges it
    // for a short-lived session. That may land either before this screen
    // mounts or a moment after, so check once and also listen.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setPhase('ready');
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setPhase((p) => (p === 'checking' ? (data.session ? 'ready' : 'invalid') : p));
    });

    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  const submit = async () => {
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Both passwords must match.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        setError(err.message);
        return;
      }
      // Force a fresh login with the new password.
      await supabase.auth.signOut();
      setPhase('done');
    } catch (e) {
      setError((e as Error).message ?? 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    color: theme.text,
    borderColor: theme.border,
    backgroundColor: theme.inputBackground,
  };

  if (phase === 'checking') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.iconCircle, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons
              name={phase === 'done' ? 'checkmark-circle-outline' : phase === 'invalid' ? 'alert-circle-outline' : 'lock-closed-outline'}
              size={30}
              color={phase === 'invalid' ? '#DC4545' : theme.primary}
            />
          </View>

          {phase === 'invalid' && (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Link expired</Text>
              <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
                This password reset link is invalid or has already been used. Request a new one.
              </Text>
              <Pressable
                onPress={() => router.replace('/(auth)/forgot-password' as any)}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>Request new link</Text>
              </Pressable>
            </>
          )}

          {phase === 'done' && (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Password updated</Text>
              <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
                You can now sign in with your new password.
              </Text>
              <Pressable
                onPress={() => router.replace('/choose-role' as any)}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>Go to login</Text>
              </Pressable>
            </>
          )}

          {phase === 'ready' && (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Set a new password</Text>
              <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
                Choose a password you haven't used before.
              </Text>

              <Text style={[styles.label, { color: theme.text }]}>New password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="At least 8 characters"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, inputStyle]}
              />

              <Text style={[styles.label, { color: theme.text }]}>Confirm password</Text>
              <TextInput
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                placeholder="Repeat it"
                placeholderTextColor={theme.secondaryText}
                style={[styles.input, inputStyle]}
              />

              {error && (
                <View style={styles.errorBox}>
                  <Text style={{ color: '#DC4545', fontSize: 13 }}>{error}</Text>
                </View>
              )}

              <Pressable
                onPress={submit}
                disabled={submitting}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, opacity: submitting ? 0.6 : 1 }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>
                  {submitting ? 'Updating…' : 'Update password'}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 22, paddingTop: 48, maxWidth: 480, width: '100%', alignSelf: 'center',
  },
  iconCircle: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 13, marginTop: 8, lineHeight: 19, textAlign: 'center' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 20, marginBottom: 6 },
  input: { height: 48, borderRadius: 11, borderWidth: 1, paddingHorizontal: 13, fontSize: 14 },
  errorBox: {
    marginTop: 14, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#DC4545',
    backgroundColor: 'rgba(220,69,69,0.08)',
  },
  primaryBtn: { marginTop: 24, paddingVertical: 15, borderRadius: 12, alignItems: 'center' },
});
