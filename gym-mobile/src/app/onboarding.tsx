import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, ApiError, Profile } from '@/lib/api';
import { signOutWithConfirm } from '@/lib/auth';
import {
  Banner,
  Button,
  Card,
  FieldLabel,
  IconWell,
  Loading,
  Screen,
  Segmented,
  TextField,
  Type,
} from '@/components/ui/kit';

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
          router.replace((p.role === 'admin' ? '/(admin)/dashboard' : '/(member)/dashboard') as any);
          return;
        }
        if (p.role === 'super_admin') {
          router.replace('/(super-admin)/dashboard' as any);
          return;
        }
        setChecking(false);
      })
      .catch(() => { if (active) router.replace('/choose-role'); });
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
      setError('Enter your gym’s name.');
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
      <Screen narrow scroll={false}>
        <Loading />
      </Screen>
    );
  }

  const first = profile?.full_name?.split(' ')[0];

  return (
    <Screen narrow edges={['top', 'bottom']}>
      <View style={{ marginTop: 16 }}>
        <IconWell name="sparkles-outline" accent size={52} />
      </View>
      <Text style={[Type.title1, { color: theme.text, marginTop: 20 }]}>
        {first ? `Almost there, ${first}` : 'Almost there'}
      </Text>
      <Text style={[Type.body, { color: theme.secondaryText, marginTop: 6, marginBottom: 22 }]}>
        Link your account to a gym to get started.
      </Text>

      <Segmented
        options={[
          { key: 'join', label: 'Join a gym' },
          { key: 'create', label: 'I run a gym' },
        ]}
        value={mode}
        onChange={(m) => { setMode(m); setError(null); }}
      />

      {mode === 'join' ? (
        <Card>
          <Text style={[Type.headline, { color: theme.text }]}>Enter your gym’s code</Text>
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 4, marginBottom: 18 }]}>
            It’s a 6-character code. Ask at the front desk or check the gym’s notice board.
          </Text>
          <FieldLabel>Join code</FieldLabel>
          <TextInput
            value={code}
            onChangeText={(t) => { setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError(null); }}
            placeholder="ABC123"
            placeholderTextColor={theme.secondaryText}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            onSubmitEditing={join}
            style={[
              styles.code,
              { color: theme.text, backgroundColor: theme.inputBackground },
              Platform.select({ web: { outlineStyle: 'none' } as object, default: {} }),
            ]}
          />
        </Card>
      ) : (
        <Card>
          <Text style={[Type.headline, { color: theme.text }]}>Set up your gym</Text>
          <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 4, marginBottom: 18 }]}>
            You’ll get a join code to share with your members.
          </Text>
          <TextField
            label="Gym name"
            icon="business-outline"
            value={gymName}
            onChangeText={(t) => { setGymName(t); setError(null); }}
            placeholder="e.g. Iron House Fitness"
            autoCapitalize="words"
          />
          <TextField
            label="Address · optional"
            icon="location-outline"
            value={address}
            onChangeText={setAddress}
            placeholder="Street, city"
          />
          <TextField
            label="Phone · optional"
            icon="call-outline"
            value={phone}
            onChangeText={setPhone}
            placeholder="+91…"
            keyboardType="phone-pad"
          />
        </Card>
      )}

      <View style={{ height: 14 }} />
      {error ? <Banner tone="danger" icon="alert-circle" title={error} /> : null}

      <Button
        label={mode === 'join' ? 'Join gym' : 'Create gym'}
        icon="arrow-forward"
        onPress={mode === 'join' ? join : create}
        loading={submitting}
      />
      <Button label="Sign out" variant="ghost" onPress={signOutWithConfirm} style={{ marginTop: 8 }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: {
    height: 64, borderRadius: Radius.md, textAlign: 'center',
    fontSize: 26, fontWeight: '900', letterSpacing: 8,
  },
});
