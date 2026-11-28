import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Gender, Profile } from '@/lib/api';

const GENDERS: { label: string; value: Gender }[] = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
  { label: 'Prefer not to say', value: 'prefer_not_to_say' },
];

type Props = {
  visible: boolean;
  profile: Profile | null;
  onClose: () => void;
  onSaved: (p: Profile) => void;
};

export default function EditProfileModal({ visible, profile, onClose, onSaved }: Props) {
  const { theme } = useAppTheme();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    setGender(profile?.gender ?? null);
    setError(null);
  }, [visible, profile]);

  const save = async () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (phone.trim() && !/^\+?\d{7,15}$/.test(phone.trim())) {
      setError('Enter a valid phone number.');
      return;
    }
    setSaving(true);
    try {
      // Backend strips nulls, so send '' to clear a field rather than null.
      const updated = await Api.updateMe({
        full_name: fullName.trim(),
        phone: phone.trim(),
        gender: gender ?? undefined,
      } as Partial<Profile>);
      onSaved(updated);
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    color: theme.text,
    borderColor: theme.border,
    backgroundColor: theme.inputBackground,
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Edit profile</Text>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: theme.text }]}>Full name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your name"
              placeholderTextColor={theme.secondaryText}
              style={[styles.input, inputStyle]}
            />

            <Text style={[styles.label, { color: theme.text }]}>Phone</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="10-digit number"
              placeholderTextColor={theme.secondaryText}
              keyboardType="phone-pad"
              style={[styles.input, inputStyle]}
            />

            <Text style={[styles.label, { color: theme.text }]}>Gender</Text>
            <View style={styles.chips}>
              {GENDERS.map((g) => {
                const on = gender === g.value;
                return (
                  <Pressable
                    key={g.value}
                    onPress={() => setGender(g.value)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? theme.primary : theme.background,
                        borderColor: on ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{
                      color: on ? theme.background : theme.text,
                      fontSize: 12, fontWeight: '700',
                    }}>
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.note, { color: theme.secondaryText }]}>
              Your email and role can't be changed here — contact your gym for those.
            </Text>
          </ScrollView>

          {error && (
            <View style={styles.errorBox}>
              <Text style={{ color: '#DC4545', fontSize: 13 }}>{error}</Text>
            </View>
          )}

          <View style={styles.row}>
            <Pressable
              onPress={onClose}
              style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
            >
              <Text style={{ color: theme.text, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={save}
              disabled={saving}
              style={[styles.btn, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
            >
              <Text style={{ color: theme.background, fontWeight: '800' }}>
                {saving ? 'Saving…' : 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 22,
  },
  card: {
    borderRadius: 18, borderWidth: 1, padding: 22,
    maxWidth: 480, width: '100%', alignSelf: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  input: { height: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  note: { fontSize: 11, lineHeight: 16, marginTop: 16 },
  errorBox: {
    marginTop: 14, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#DC4545',
    backgroundColor: 'rgba(220,69,69,0.08)',
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 11,
  },
});
