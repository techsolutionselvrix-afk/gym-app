import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Api, ApiError } from '@/lib/api';
import { Banner, BrandMark, Button, Screen, TextField, TopBar, Type } from '@/components/ui/kit';

const routeForRole = (r: string) => {
  if (r === 'super_admin') return '/(super-admin)/dashboard';
  if (r === 'admin') return '/(admin)/dashboard';
  return '/(member)/dashboard';
};

export default function LoginScreen() {
  const { theme } = useAppTheme();
  const { role } = useLocalSearchParams<{ role?: string }>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(
          /invalid login credentials/i.test(authError.message)
            ? 'That email and password don’t match. Try again or reset your password.'
            : /email not confirmed/i.test(authError.message)
            ? 'Confirm your email first — check your inbox for the link we sent.'
            : authError.message,
        );
        return;
      }
      const me = await Api.me();
      if (!me.gym_id && me.role !== 'super_admin') {
        router.replace({ pathname: '/onboarding', params: { role: role ?? 'member' } } as any);
        return;
      }
      router.replace(routeForRole(me.role) as any);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <TopBar backTo="/" />

      <BrandMark size={44} />
      <Text style={[Type.title1, { color: theme.text, marginTop: 20 }]}>Welcome back</Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 6, marginBottom: 26 }]}>
        Sign in to pick up where you left off.
      </Text>

      <TextField
        label="Email"
        icon="mail-outline"
        value={email}
        onChangeText={(t) => { setEmail(t); setError(null); }}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <TextField
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={(t) => { setPassword(t); setError(null); }}
        placeholder="Your password"
        secureTextEntry
        autoComplete="password"
        onSubmitEditing={handleLogin}
        returnKeyType="go"
      />

      <Pressable
        onPress={() => router.push('/(auth)/forgot-password' as any)}
        style={styles.forgot}
        hitSlop={8}
      >
        <Text style={[Type.callout, { color: theme.primary }]}>Forgot password?</Text>
      </Pressable>

      {error ? <Banner tone="danger" icon="alert-circle" title={error} /> : null}

      <Button label="Sign in" onPress={handleLogin} loading={submitting} />

      <View style={styles.footer}>
        <Text style={[Type.callout, { color: theme.secondaryText }]}>New to GymSync? </Text>
        <Pressable
          onPress={() => router.push({ pathname: '/choose-role', params: { intent: 'signup' } })}
          hitSlop={8}
        >
          <Text style={[Type.callout, { color: theme.primary }]}>Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -4, marginBottom: 18 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
});
