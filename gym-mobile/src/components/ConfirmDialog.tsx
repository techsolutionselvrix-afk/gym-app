import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Button, Type } from '@/components/ui/kit';

type Request = {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
};

type Listener = (req: Request | null) => void;
const listeners = new Set<Listener>();

export function showConfirm(req: Request) {
  listeners.forEach((l) => l(req));
}

function closeAll() {
  listeners.forEach((l) => l(null));
}

export function ConfirmHost() {
  const { theme } = useAppTheme();
  const [req, setReq] = useState<Request | null>(null);

  useEffect(() => {
    const l: Listener = (r) => setReq(r);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  if (!req) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeAll}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeAll} />
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View
            style={[
              styles.icon,
              { backgroundColor: req.destructive ? theme.dangerSurface : theme.primarySoft },
            ]}
          >
            <Ionicons
              name={req.destructive ? 'alert-circle' : 'help-circle'}
              size={24}
              color={req.destructive ? theme.danger : theme.primary}
            />
          </View>
          <Text style={[Type.title3, { color: theme.text, textAlign: 'center' }]}>{req.title}</Text>
          {req.message ? (
            <Text style={[Type.body, { color: theme.secondaryText, textAlign: 'center', marginTop: 6 }]}>
              {req.message}
            </Text>
          ) : null}

          <View style={styles.row}>
            <Button
              label={req.cancelText ?? 'Cancel'}
              variant="secondary"
              size="md"
              onPress={closeAll}
              style={{ flex: 1 }}
            />
            <Button
              label={req.confirmText ?? 'Confirm'}
              variant={req.destructive ? 'danger' : 'primary'}
              size="md"
              onPress={() => {
                const onConfirm = req.onConfirm;
                closeAll();
                onConfirm();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24,
  },
  card: {
    borderRadius: Radius.lg, padding: 22, alignItems: 'stretch',
    maxWidth: 380, width: '100%', alignSelf: 'center',
  },
  icon: {
    width: 48, height: 48, borderRadius: Radius.pill,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 14,
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 20 },
});
