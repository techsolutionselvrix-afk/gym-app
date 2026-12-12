import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Gender, Profile } from '@/lib/api';
import { Button, ChoiceChips, FieldLabel, Sheet, TextField, Type } from '@/components/ui/kit';

const GENDERS: { key: Gender; label: string }[] = [
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
  { key: 'other', label: 'Other' },
  { key: 'prefer_not_to_say', label: 'Prefer not to say' },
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
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    setGender(profile?.gender ?? null);
    setErrors({});
  }, [visible, profile]);

  const save = async () => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.name = 'Enter your full name.';
    if (phone.trim() && !/^\+?\d{7,15}$/.test(phone.trim())) next.phone = 'Enter a valid phone number.';
    setErrors(next);
    if (Object.keys(next).length) return;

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
      setErrors({ form: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Edit profile"
      subtitle="Your email and role can only be changed by your gym."
      footer={<Button label="Save changes" onPress={save} loading={saving} />}
    >
      <TextField
        label="Full name"
        value={fullName}
        onChangeText={(t) => { setFullName(t); setErrors((e) => ({ ...e, name: '' })); }}
        placeholder="Your name"
        autoCapitalize="words"
        error={errors.name}
      />
      <TextField
        label="Phone"
        value={phone}
        onChangeText={(t) => { setPhone(t); setErrors((e) => ({ ...e, phone: '' })); }}
        placeholder="10-digit number"
        keyboardType="phone-pad"
        error={errors.phone}
      />
      <FieldLabel>Gender</FieldLabel>
      <ChoiceChips options={GENDERS} value={gender} onChange={setGender} />
      {errors.form ? (
        <Text style={[Type.caption, { color: theme.danger, marginBottom: 8 }]}>{errors.form}</Text>
      ) : null}
    </Sheet>
  );
}
