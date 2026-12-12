import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Banner, Button, IconWell, Loading, Screen, TextField, Type } from '@/components/ui/kit';

type Phase = 'checking' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordScreen() {
  const { theme } = useAppTheme();
  const [phase, setPhase] = useState<Phase>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    // The recovery token in the URL is exchanged for a short-lived session,
    // which can land before this screen mounts or just after — so check once
    // and also listen.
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
    const next: Record<string, string> = {};
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    if (confirm !== password) next.confirm = 'Passwords don’t match.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrors({ form: error.message });
        return;
      }
      // Force a fresh sign-in with the new password.
      await supabase.auth.signOut();
      setPhase('done');
    } catch (e) {
      setErrors({ form: (e as Error).message ?? 'Could not update password.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (phase === 'checking') {
    return (
      <Screen narrow scroll={false}>
        <Loading label="Verifying your link…" />
      </Screen>
    );
  }

  if (phase === 'invalid' || phase === 'done') {
    const done = phase === 'done';
    return (
      <Screen narrow edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', marginTop: 56, marginBottom: 30 }}>
          <IconWell
            name={done ? 'checkmark-circle' : 'time-outline'}
            tone={done ? 'accent' : 'danger'}
            size={72}
          />
          <Text style={[Type.title1, { color: theme.text, marginTop: 22 }]}>
            {done ? 'Password updated' : 'Link expired'}
          </Text>
          <Text style={[Type.body, { color: theme.secondaryText, textAlign: 'center', marginTop: 8 }]}>
            {done
              ? 'Sign in with your new password to continue.'
              : 'This reset link is invalid or has already been used. Request a new one.'}
          </Text>
        </View>
        <Button
          label={done ? 'Go to sign in' : 'Request a new link'}
          onPress={() => router.replace((done ? '/(auth)/login' : '/(auth)/forgot-password') as any)}
        />
      </Screen>
    );
  }

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <View style={{ marginTop: 24 }}>
        <IconWell name="lock-closed-outline" accent size={52} />
      </View>
      <Text style={[Type.title1, { color: theme.text, marginTop: 20 }]}>Choose a new password</Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 6, marginBottom: 26 }]}>
        Pick something you haven’t used before.
      </Text>

      <TextField
        label="New password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={(t) => { setPassword(t); setErrors((e) => ({ ...e, password: '' })); }}
        placeholder="At least 8 characters"
        secureTextEntry
        autoComplete="new-password"
        error={errors.password}
      />
      <TextField
        label="Confirm password"
        icon="lock-closed-outline"
        value={confirm}
        onChangeText={(t) => { setConfirm(t); setErrors((e) => ({ ...e, confirm: '' })); }}
        placeholder="Type it again"
        secureTextEntry
        autoComplete="new-password"
        error={errors.confirm}
      />

      {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}

      <Button label="Update password" onPress={submit} loading={submitting} />
    </Screen>
  );
}
