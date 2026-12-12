import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Button, FieldLabel, Sheet, Type } from '@/components/ui/kit';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function formatTimeLabel(value: string) {
  if (!/^\d{2}:\d{2}$/.test(value)) return value;
  const [h, m] = value.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

type Props = {
  label: string;
  /** "HH:MM" in 24h, or '' when unset. */
  value: string;
  onChange: (next: string) => void;
  error?: string;
};

export default function TimeField({ label, value, onChange, error }: Props) {
  const { theme } = useAppTheme();
  const [open, setOpen] = useState(false);

  const [hour, minute] = useMemo(() => {
    if (/^\d{2}:\d{2}$/.test(value)) {
      const [h, m] = value.split(':').map(Number);
      return [h, m];
    }
    return [7, 0];
  }, [value]);

  const pick = (h: number, m: number) => onChange(`${pad(h)}:${pad(m)}`);

  const column = (items: number[], current: number, onPick: (n: number) => void) => (
    <ScrollView style={styles.col} showsVerticalScrollIndicator={false}>
      {items.map((n) => {
        const on = n === current;
        return (
          <Pressable
            key={n}
            onPress={() => onPick(n)}
            style={[styles.cell, on && { backgroundColor: theme.primary }]}
          >
            <Text style={{ color: on ? theme.onPrimary : theme.text, fontWeight: on ? '800' : '600', fontSize: 15 }}>
              {pad(n)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={{ marginBottom: 14 }}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.field, {
          backgroundColor: theme.inputBackground,
          borderColor: error ? theme.danger : 'transparent',
        }]}
      >
        <Ionicons name="time-outline" size={18} color={theme.secondaryText} />
        <Text style={{ flex: 1, color: value ? theme.text : theme.secondaryText, fontSize: 15, fontWeight: '500' }}>
          {value ? formatTimeLabel(value) : 'Select'}
        </Text>
      </Pressable>
      {error ? <Text style={[Type.caption, { color: theme.danger, marginTop: 6 }]}>{error}</Text> : null}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={formatTimeLabel(`${pad(hour)}:${pad(minute)}`)}
        footer={<Button label="Done" onPress={() => { pick(hour, minute); setOpen(false); }} />}
      >
        <View style={styles.columns}>
          <View style={{ flex: 1 }}>
            <Text style={[Type.micro, styles.colHead, { color: theme.secondaryText }]}>HOUR</Text>
            {column(HOURS, hour, (h) => pick(h, minute))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[Type.micro, styles.colHead, { color: theme.secondaryText }]}>MINUTE</Text>
            {column(MINUTES, minute, (m) => pick(hour, m))}
          </View>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 50, borderRadius: Radius.md, borderWidth: 1.5,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
  },
  columns: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  colHead: { textAlign: 'center', marginBottom: 8 },
  col: { height: 220 },
  cell: { paddingVertical: 11, borderRadius: Radius.sm, alignItems: 'center', marginBottom: 2 },
});
