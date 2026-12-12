import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { sendPasswordReset } from '@/lib/auth';
import { Banner, Button, IconWell, Screen, TextField, TopBar, Type } from '@/components/ui/kit';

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
      await sendPasswordReset(e);
      // Same confirmation whether or not the account exists, so this can't be
      // used to probe which emails are registered.
      setSent(true);
    } catch (e) {
      setError((e as Error).message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <Screen narrow edges={['top', 'bottom']}>
        <TopBar backTo="/(auth)/login" />
        <View style={{ alignItems: 'center', marginTop: 32 }}>
          <IconWell name="mail-unread-outline" accent size={72} />
          <Text style={[Type.title1, { color: theme.text, marginTop: 22 }]}>Check your email</Text>
          <Text style={[Type.body, { color: theme.secondaryText, textAlign: 'center', marginTop: 8 }]}>
            If an account exists for
          </Text>
          <Text style={[Type.headline, { color: theme.text, marginTop: 2 }]}>{email.trim()}</Text>
          <Text style={[Type.body, { color: theme.secondaryText, textAlign: 'center', marginTop: 2, marginBottom: 30 }]}>
            we’ve sent a link to reset your password. It expires in one hour.
          </Text>
        </View>
        <Button label="Back to sign in" onPress={() => router.replace('/(auth)/login' as any)} />
        <Button
          label="Use a different email"
          variant="ghost"
          onPress={() => { setSent(false); setEmail(''); }}
          style={{ marginTop: 8 }}
        />
      </Screen>
    );
  }

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <TopBar backTo="/(auth)/login" />

      <IconWell name="key-outline" accent size={52} />
      <Text style={[Type.title1, { color: theme.text, marginTop: 20 }]}>Reset your password</Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 6, marginBottom: 26 }]}>
        Enter the email you signed up with and we’ll send you a link to choose a new one.
      </Text>

      <TextField
        label="Email"
        icon="mail-outline"
        value={email}
        onChangeText={(t) => { setEmail(t); setError(null); }}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        onSubmitEditing={submit}
      />

      {error ? <Banner tone="danger" icon="alert-circle" title={error} /> : null}

      <Button label="Send reset link" onPress={submit} loading={submitting} />
    </Screen>
  );
}
