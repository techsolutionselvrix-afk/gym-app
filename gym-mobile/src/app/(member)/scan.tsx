import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, ApiError } from '@/lib/api';
import { Banner, Button, EmptyState, Loading, Screen, TopBar, Type } from '@/components/ui/kit';

type Status = { kind: 'idle' | 'loading' | 'ok' | 'error'; msg?: string };

// The gym's QR encodes its gym id (a UUID). Anything else isn't ours.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ScanScreen() {
  const { theme } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const handleScanned = async (data: string) => {
    setScanned(true);
    const gymId = data.trim();
    if (!UUID_RE.test(gymId)) {
      setStatus({ kind: 'error', msg: 'That isn’t a GymSync code. Scan the QR code at your gym’s front desk.' });
      return;
    }
    setStatus({ kind: 'loading' });
    try {
      await Api.checkIn(gymId);
      setStatus({ kind: 'ok', msg: 'You’re checked in. Have a great workout!' });
    } catch (e) {
      setStatus({ kind: 'error', msg: (e instanceof ApiError ? e.message : (e as Error).message) || 'Check-in failed.' });
    }
  };

  const reset = () => {
    setScanned(false);
    setStatus({ kind: 'idle' });
  };

  const header = <TopBar title="Check in" backTo="/(member)/dashboard" />;

  if (!permission) {
    return <Screen narrow>{header}<Loading label="Checking camera access…" /></Screen>;
  }

  if (!permission.granted) {
    return (
      <Screen narrow>
        {header}
        <EmptyState
          icon="camera-outline"
          title="Camera access needed"
          body="We use your camera only to read the gym’s QR code. Nothing is recorded or uploaded."
          action={<Button label="Allow camera" icon="camera" onPress={requestPermission} />}
        />
      </Screen>
    );
  }

  return (
    <Screen narrow>
      {header}

      <Text style={[Type.body, { color: theme.secondaryText, marginBottom: 16, textAlign: 'center' }]}>
        Point your camera at the QR code at the front desk.
      </Text>

      <View style={[styles.camera, { backgroundColor: theme.card }]}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={scanned ? undefined : ({ data }) => { void handleScanned(data); }}
        />
        <View pointerEvents="none" style={styles.overlay}>
          <View style={styles.frame}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
              <View
                key={c}
                style={[
                  styles.corner,
                  { borderColor: status.kind === 'ok' ? theme.primary : '#FFFFFF' },
                  c === 'tl' && { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
                  c === 'tr' && { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
                  c === 'bl' && { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
                  c === 'br' && { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
                ]}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={{ marginTop: 16 }}>
        {status.kind === 'loading' ? (
          <Banner tone="info" icon="sync-outline" title="Checking you in…" />
        ) : status.kind === 'ok' ? (
          <Banner tone="accent" icon="checkmark-circle" title={status.msg!} />
        ) : status.kind === 'error' ? (
          <Banner tone="danger" icon="close-circle" title={status.msg!} />
        ) : (
          <Banner tone="neutral" icon="scan-outline" title="Hold steady"
            body="The scan happens automatically once the code is inside the frame." />
        )}
      </View>

      {scanned && status.kind !== 'loading' ? (
        <Button label="Scan again" icon="refresh-outline" variant="secondary" onPress={reset} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: { width: '100%', aspectRatio: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  frame: { width: '64%', aspectRatio: 1 },
  corner: { position: 'absolute', width: 36, height: 36 },
});
