import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import {
  Banner,
  Button,
  ChoiceChips,
  Chip,
  FieldLabel,
  IconWell,
  Screen,
  Sheet,
  TextField,
  TopBar,
  Type,
} from '@/components/ui/kit';

type GenderValue = 'male' | 'female' | 'other' | 'prefer_not_to_say';
const GENDERS: { key: GenderValue; label: string }[] = [
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
  { key: 'other', label: 'Other' },
  { key: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export default function RegisterScreen() {
  const { theme } = useAppTheme();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const isOwner = role === 'owner';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<GenderValue | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<null | { email: string; hasSession: boolean }>(null);

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e));

  const handleRegister = async () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!/^\d{10}$/.test(phone.trim())) next.phone = 'Enter a 10-digit mobile number.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    if (confirmPassword !== password) next.confirm = 'Passwords don’t match.';
    if (!gender) next.gender = 'Choose an option.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            phone: phone.trim(),
            gender,
            requested_role: role ?? 'member',
          },
        },
      });
      if (error) {
        const m = error.message || '';
        setErrors({
          form: /rate limit|over_email_send/i.test(m)
            ? 'Too many sign-up attempts right now. Wait a few minutes and try again.'
            : /already registered|already exists/i.test(m)
            ? 'An account with this email already exists. Try signing in instead.'
            : m,
        });
        return;
      }
      setSuccess({ email: email.trim(), hasSession: !!data.session });
    } catch (e) {
      setErrors({ form: (e as Error).message ?? 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    setSuccess(null);
    router.replace({ pathname: '/(auth)/login', params: { role: role ?? 'member' } });
  };

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <TopBar backTo="/choose-role" />

      <Chip
        accent
        icon={isOwner ? 'business-outline' : 'person-outline'}
        label={isOwner ? 'GYM OWNER' : 'GYM MEMBER'}
      />
      <Text style={[Type.title1, { color: theme.text, marginTop: 14 }]}>Create your account</Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 6, marginBottom: 24 }]}>
        {isOwner
          ? 'You’ll set up your gym right after you sign in.'
          : 'You’ll join your gym with its code right after you sign in.'}
      </Text>

      <TextField
        label="Full name"
        icon="person-outline"
        value={name}
        onChangeText={(t) => { setName(t); clear('name'); }}
        placeholder="e.g. Priya Sharma"
        autoCapitalize="words"
        autoComplete="name"
        error={errors.name}
      />
      <TextField
        label="Email"
        icon="mail-outline"
        value={email}
        onChangeText={(t) => { setEmail(t); clear('email'); }}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        error={errors.email}
      />
      <TextField
        label="Mobile number"
        icon="call-outline"
        value={phone}
        onChangeText={(t) => { setPhone(t.replace(/\D/g, '')); clear('phone'); }}
        placeholder="10-digit number"
        keyboardType="phone-pad"
        maxLength={10}
        error={errors.phone}
      />
      <TextField
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={(t) => { setPassword(t); clear('password'); }}
        placeholder="At least 8 characters"
        secureTextEntry
        autoComplete="new-password"
        error={errors.password}
      />
      <TextField
        label="Confirm password"
        icon="lock-closed-outline"
        value={confirmPassword}
        onChangeText={(t) => { setConfirmPassword(t); clear('confirm'); }}
        placeholder="Type it again"
        secureTextEntry
        autoComplete="new-password"
        error={errors.confirm}
      />

      <FieldLabel>Gender</FieldLabel>
      <ChoiceChips options={GENDERS} value={gender} onChange={(g) => { setGender(g); clear('gender'); }} />
      {errors.gender ? (
        <Text style={[Type.caption, { color: theme.danger, marginTop: -6, marginBottom: 14 }]}>{errors.gender}</Text>
      ) : null}

      {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}

      <Button label="Create account" icon="arrow-forward" onPress={handleRegister} loading={submitting} />

      <View style={styles.footer}>
        <Text style={[Type.callout, { color: theme.secondaryText }]}>Already have an account? </Text>
        <Pressable onPress={() => router.push({ pathname: '/(auth)/login', params: { role: role ?? 'member' } })} hitSlop={8}>
          <Text style={[Type.callout, { color: theme.primary }]}>Sign in</Text>
        </Pressable>
      </View>

      <Sheet
        visible={!!success}
        onClose={goToLogin}
        title={success?.hasSession ? 'Account created' : 'Check your email'}
        footer={<Button label="Go to sign in" onPress={goToLogin} />}
      >
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <IconWell name={success?.hasSession ? 'checkmark-circle' : 'mail-unread-outline'} accent size={64} />
          <Text style={[Type.body, { color: theme.secondaryText, textAlign: 'center', marginTop: 16 }]}>
            {success?.hasSession
              ? 'You can now sign in with your email and password.'
              : 'We sent a confirmation link to'}
          </Text>
          {!success?.hasSession && (
            <>
              <Text style={[Type.headline, { color: theme.text, marginTop: 4 }]}>{success?.email}</Text>
              <Text style={[Type.caption, { color: theme.secondaryText, textAlign: 'center', marginTop: 10 }]}>
                Open it to confirm your account, then come back and sign in. Check spam if it doesn’t arrive in a minute.
              </Text>
            </>
          )}
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
});
