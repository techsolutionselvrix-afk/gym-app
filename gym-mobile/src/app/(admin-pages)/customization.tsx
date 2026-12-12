import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, ApiError, Gym } from '@/lib/api';
import { Coords, LocationError, formatCoords, getCurrentCoords, mapsUrl } from '@/lib/location';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  Screen,
  SectionHeader,
  StatusPill,
  TextField,
  TopBar,
  Type,
} from '@/components/ui/kit';

export default function GymSettingsScreen() {
  const { theme, themeMode, toggleTheme } = useAppTheme();
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);

  const hydrate = (g: Gym) => {
    setGym(g);
    setName(g.name ?? '');
    setAddress(g.address ?? '');
    setPhone(g.phone ?? '');
    setEmail(g.email ?? '');
    setCoords(g.latitude != null && g.longitude != null ? { latitude: g.latitude, longitude: g.longitude } : null);
  };

  const load = useCallback(async () => {
    const me = await Api.me().catch(() => null);
    if (me?.gym_id) {
      const g = await Api.getGym(me.gym_id).catch(() => null);
      if (g) hydrate(g);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const dirty =
    !!gym &&
    (name !== (gym.name ?? '') || address !== (gym.address ?? '') ||
      phone !== (gym.phone ?? '') || email !== (gym.email ?? ''));

  const save = async () => {
    if (!gym) return;
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'At least 2 characters.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const updated = await Api.updateGym(gym.id, {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
      } as Partial<Gym>);
      hydrate(updated);
      setNotice({ tone: 'accent', text: 'Gym details saved.' });
    } catch (e) {
      setNotice({ tone: 'danger', text: e instanceof ApiError ? e.message : (e as Error).message });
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
      }
    } catch { /* the code is on screen; copying is a convenience */ }
  };

  const captureLocation = async () => {
    setNotice(null);
    setLocating(true);
    try {
      const c = await getCurrentCoords();
      if (gym) {
        // Save immediately — a pin the owner has to remember to save is one that goes missing.
        const updated = await Api.updateGym(gym.id, { latitude: c.latitude, longitude: c.longitude } as Partial<Gym>);
        hydrate(updated);
        setNotice({ tone: 'accent', text: 'Location pin saved.' });
      }
    } catch (e) {
      setNotice({
        tone: 'danger',
        text: e instanceof LocationError || e instanceof ApiError ? e.message : (e as Error).message,
      });
    } finally {
      setLocating(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <TopBar title="Gym settings" backTo="/(admin)/more" />
        <Loading />
      </Screen>
    );
  }

  if (!gym) {
    return (
      <Screen>
        <TopBar title="Gym settings" backTo="/(admin)/more" />
        <EmptyState icon="business-outline" title="No gym linked" body="Your account isn’t attached to a gym yet." />
      </Screen>
    );
  }

  return (
    <Screen footer={dirty ? <Button label="Save changes" icon="checkmark" onPress={save} loading={saving} /> : undefined}>
      <TopBar title="Gym settings" backTo="/(admin)/more" />

      {notice ? (
        <Banner tone={notice.tone} icon={notice.tone === 'accent' ? 'checkmark-circle' : 'alert-circle'}
          title={notice.text} onPress={() => setNotice(null)} />
      ) : null}

      {/* Join code */}
      <Card style={[styles.codeCard, { backgroundColor: theme.primary }]}>
        <Text style={[Type.micro, { color: theme.onPrimary, opacity: 0.75 }]}>MEMBER JOIN CODE</Text>
        <Text style={[styles.code, { color: theme.onPrimary }]}>{gym.join_code ?? '——'}</Text>
        <Text style={[Type.caption, { color: theme.onPrimary, opacity: 0.8 }]}>
          New members enter this once when they sign up. Put it on your front desk.
        </Text>
        {Platform.OS === 'web' ? (
          <Button
            label={copied ? 'Copied' : 'Copy code'}
            icon={copied ? 'checkmark' : 'copy-outline'}
            size="md"
            variant="secondary"
            onPress={copyCode}
            style={{ marginTop: 16, alignSelf: 'flex-start' }}
          />
        ) : null}
      </Card>

      <SectionHeader title="Details" />
      <Card style={{ marginBottom: 18, paddingBottom: 2 }}>
        <TextField label="Gym name" icon="business-outline" value={name}
          onChangeText={(t) => { setName(t); setErrors((e) => ({ ...e, name: '' })); }} error={errors.name} />
        <TextField label="Address" icon="location-outline" value={address} onChangeText={setAddress}
          placeholder="Street, area, city" />
        <TextField label="Phone" icon="call-outline" value={phone} onChangeText={setPhone}
          keyboardType="phone-pad" placeholder="+91…" />
        <TextField label="Contact email" icon="mail-outline" value={email} autoCapitalize="none"
          keyboardType="email-address" onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: '' })); }}
          placeholder="hello@yourgym.com" error={errors.email} />
      </Card>

      <SectionHeader title="Location" />
      <Card style={{ marginBottom: 18 }}>
        <View style={styles.locRow}>
          <View style={[styles.pin, { backgroundColor: coords ? theme.primarySoft : theme.elevated }]}>
            <Ionicons name={coords ? 'location' : 'location-outline'} size={22}
              color={coords ? theme.primary : theme.secondaryText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[Type.callout, { color: theme.text }]}>{coords ? 'Pin saved' : 'No pin yet'}</Text>
            <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 2 }]}>
              {coords
                ? formatCoords(coords.latitude, coords.longitude)
                : 'Set it while you’re at the gym — we read it from this device.'}
            </Text>
          </View>
          {coords ? (
            <Button label="Map" size="sm" variant="ghost" icon="open-outline"
              onPress={() => Linking.openURL(mapsUrl(coords.latitude, coords.longitude)).catch(() => {})} />
          ) : null}
        </View>
        <Button
          label={coords ? 'Move pin to my location' : 'Use my current location'}
          icon="navigate-outline"
          variant="secondary"
          size="md"
          loading={locating}
          onPress={captureLocation}
          style={{ marginTop: 14 }}
        />
      </Card>

      <SectionHeader title="Preferences" />
      <ListGroup>
        <ListRow
          icon={themeMode === 'dark' ? 'moon-outline' : 'sunny-outline'}
          iconTone="accent"
          title="Appearance"
          subtitle={themeMode === 'dark' ? 'Dark' : 'Light'}
          onPress={toggleTheme}
          chevron={false}
          right={<Text style={[Type.micro, { color: theme.primary }]}>SWITCH</Text>}
        />
        <ListRow
          icon="shield-checkmark-outline"
          title="Gym status"
          subtitle="Only GymSync support can change this"
          chevron={false}
          right={<StatusPill label={gym.status} tone={gym.status === 'active' ? 'accent' : gym.status === 'trial' ? 'warning' : 'danger'} />}
        />
      </ListGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeCard: { marginBottom: 22, padding: 20 },
  code: { fontSize: 40, fontWeight: '900', letterSpacing: 10, marginVertical: 8 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pin: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
