import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, PaymentInfo, PaymentRequest } from '@/lib/api';
import {
  Banner,
  Card,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Screen,
  SectionHeader,
  StatusPill,
  Type,
} from '@/components/ui/kit';

export default function PricingScreen() {
  const { theme } = useAppTheme();
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        Api.paymentInfo().catch(() => null),
        Api.allPayments().catch(() => [] as PaymentRequest[]),
      ]).then(([i, p]) => {
        if (!active) return;
        setInfo(i);
        setPayments(p ?? []);
        setLoading(false);
      });
      return () => { active = false; };
    }, []),
  );

  const sold = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of payments) if (p.status === 'verified') m.set(p.plan_id, (m.get(p.plan_id) ?? 0) + 1);
    return m;
  }, [payments]);

  return (
    <Screen>
      <PageHeader title="Pricing" subtitle="What gyms pay for GymSync" />

      {loading ? (
        <Loading />
      ) : !info ? (
        <Banner tone="danger" icon="alert-circle" title="Couldn’t load pricing." />
      ) : (
        <>
          {info.plans.map((p) => {
            const perMonth = Math.round(p.price_inr / (p.days / 30));
            const best = p.id === 'yearly';
            return (
              <Card key={p.id} style={[styles.tier, best && { borderWidth: 1.5, borderColor: theme.primary }]}>
                <View style={{ flex: 1 }}>
                  <View style={styles.tierTop}>
                    <Text style={[Type.headline, { color: theme.text }]}>{p.name}</Text>
                    {best ? <StatusPill label="Best value" tone="accent" /> : null}
                  </View>
                  <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>
                    {p.days} days · ₹{perMonth.toLocaleString('en-IN')}/month
                  </Text>
                  <Text style={[Type.title1, { color: theme.text, marginTop: 10 }]}>
                    ₹{p.price_inr.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[Type.title2, { color: theme.primary }]}>{sold.get(p.id) ?? 0}</Text>
                  <Text style={[Type.caption, { color: theme.secondaryText }]}>sold</Text>
                </View>
              </Card>
            );
          })}

          <SectionHeader title="Payment setup" />
          <ListGroup style={{ marginBottom: 14 }}>
            <ListRow
              icon="wallet-outline"
              iconTone={info.upi_id ? 'accent' : 'danger'}
              title={info.upi_id ?? 'UPI ID not configured'}
              subtitle={info.upi_id ? `Payee name: ${info.upi_name}` : 'Owners can’t pay until PLATFORM_UPI_ID is set'}
            />
            <ListRow
              icon="qr-code-outline"
              iconTone={info.qr_image_url ? 'accent' : 'neutral'}
              title="QR image"
              subtitle={info.qr_image_url ? 'Shown in the payment sheet' : 'Not set — owners pay with the UPI ID'}
            />
          </ListGroup>

          <Text style={[Type.caption, { color: theme.secondaryText }]}>
            Prices and payment details are set on the server (APP_SUBSCRIPTION_PLANS and PLATFORM_UPI_* in the
            backend environment). Changing them needs a backend deploy.
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tier: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  tierTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
