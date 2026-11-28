import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';

/** Where Supabase sends the user after they click the reset link. */
function resetRedirectUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/reset-password`;
  }
  return undefined;
}

export default function ForgotPasswordScreen() {
  const { theme } = useAppTheme();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const e = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(e, {
        redirectTo: resetRedirectUrl(),
      });
      if (err && !/rate limit/i.test(err.message)) {
        setError(err.message);
        return;
      }
      if (err) {
        setError('Too many requests. Wait a few minutes and try again.');
        return;
      }
      // Always show the same confirmation so this can't be used to probe
      // which emails have accounts.
      setSent(true);
    } catch (e) {
      setError((e as Error).message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} hitSlop={10} style={{ alignSelf: 'flex-start' }}>
            <Ionicons name="chevron-back" size={28} color={theme.text} />
          </Pressable>

          {sent ? (
            <View style={{ marginTop: 40, alignItems: 'center' }}>
              <View style={[styles.iconCircle, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Ionicons name="mail-outline" size={30} color={theme.primary} />
              </View>
              <Text style={[styles.title, { color: theme.text }]}>Check your email</Text>
              <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
                If an account exists for {email.trim()}, we've sent a link to reset your password.
                The link expires in one hour.
              </Text>
              <Pressable
                onPress={() => router.replace('/(auth)/login' as any)}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 28, alignSelf: 'stretch' }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>Back to login</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={[styles.title, { color: theme.text, marginTop: 28, textAlign: 'left' }]}>
                Forgot password?
              </Text>
              <Text style={[styles.subtitle, { color: theme.secondaryText, textAlign: 'left' }]}>
                Enter the email you signed up with and we'll send you a reset link.
              </Text>

              <Text style={[styles.label, { color: theme.text }]}>Email address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={theme.secondaryText}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, {
                  color: theme.text, borderColor: theme.border, backgroundColor: theme.inputBackground,
                }]}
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
                  {submitting ? 'Sending…' : 'Send reset link'}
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
  content: { padding: 22, maxWidth: 480, width: '100%', alignSelf: 'center' },
  iconCircle: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 13, marginTop: 8, lineHeight: 19, textAlign: 'center' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 24, marginBottom: 6 },
  input: { height: 48, borderRadius: 11, borderWidth: 1, paddingHorizontal: 13, fontSize: 14 },
  errorBox: {
    marginTop: 14, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#DC4545',
    backgroundColor: 'rgba(220,69,69,0.08)',
  },
  primaryBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 12, alignItems: 'center' },
});
