import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import {
  Api,
  ApiError,
  AppSubscription,
  AppSubscriptionPlan,
  PaymentInfo,
  PaymentRequest,
} from '@/lib/api';
import {
  Banner,
  Button,
  Card,
  FieldLabel,
  ListGroup,
  ListRow,
  Loading,
  Screen,
  SectionHeader,
  Sheet,
  StatusPill,
  TextField,
  TopBar,
  Type,
} from '@/components/ui/kit';

const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function AppSubscriptionScreen() {
  const { theme } = useAppTheme();
  const [sub, setSub] = useState<AppSubscription | null>(null);
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [history, setHistory] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [payFor, setPayFor] = useState<AppSubscriptionPlan | null>(null);
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const [s, i, h] = await Promise.all([
      Api.getMyAppSubscription().catch(() => null),
      Api.paymentInfo().catch(() => null),
      Api.myPayments().catch(() => [] as PaymentRequest[]),
    ]);
    setSub(s);
    setInfo(i);
    setHistory(h ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openUpiApp = (plan: AppSubscriptionPlan) => {
    if (!info?.upi_id) return;
    const q = new URLSearchParams({
      pa: info.upi_id, pn: info.upi_name, am: String(plan.price_inr), cu: 'INR', tn: `GymSync ${plan.name}`,
    });
    Linking.openURL(`upi://pay?${q.toString()}`).catch(() => {
      setError('No UPI app found on this device. Pay to the UPI ID above from any UPI app.');
    });
  };

  const copyUpi = async () => {
    if (!info?.upi_id) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(info.upi_id);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch { /* ID is visible on screen */ }
  };

  const submit = async () => {
    if (!payFor) return;
    setError(null);
    const ref = utr.trim();
    if (!/^[A-Za-z0-9]{10,22}$/.test(ref)) {
      setError('Enter the reference / UTR number from your UPI app (10–22 letters or digits).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await Api.submitPayment(payFor.id, ref);
      setSub(res.subscription);
      setPayFor(null);
      setUtr('');
      setNotice(`You’re covered until ${fmtDate(res.subscription.ends_at)}. We’ll confirm your payment shortly.`);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !sub) {
    return (
      <Screen>
        <TopBar title="GymSync subscription" backTo="/(admin)/more" />
        {loading ? <Loading /> : <Banner tone="danger" title="Couldn’t load your subscription." />}
      </Screen>
    );
  }

  const daysLeft = sub.days_remaining;
  const expired = daysLeft <= 0;
  const urgent = !expired && daysLeft <= 7;
  const tone = expired ? 'danger' : urgent ? 'warning' : 'accent';
  const toneColor = expired ? theme.danger : urgent ? theme.warning : theme.primary;
  // Fraction of a 30-day month left, for the progress bar.
  const fill = Math.max(0.04, Math.min(1, daysLeft / 30));

  return (
    <Screen>
      <TopBar title="GymSync subscription" backTo="/(admin)/more" />

      {notice ? <Banner tone="accent" icon="checkmark-circle" title={notice} onPress={() => setNotice(null)} /> : null}

      <Card style={{ marginBottom: 14, padding: 20 }}>
        <View style={styles.heroTop}>
          <StatusPill label={expired ? 'Expired' : urgent ? 'Renew soon' : 'Active'} tone={tone} />
          {sub.pending_verification ? <StatusPill label="Payment in review" tone="info" /> : null}
        </View>
        <View style={styles.daysRow}>
          <Text style={[Type.display, { color: theme.text }]}>{Math.max(0, daysLeft)}</Text>
          <Text style={[Type.headline, { color: theme.secondaryText, marginBottom: 10 }]}>days left</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.elevated }]}>
          <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: toneColor }]} />
        </View>
        <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 10 }]}>
          {expired ? 'Expired on' : 'Valid until'} {fmtDate(sub.ends_at)}
        </Text>
      </Card>

      {sub.pending_verification ? (
        <Banner tone="info" icon="hourglass-outline" title="Your payment is being verified"
          body="Access is already extended — there’s nothing else you need to do." />
      ) : null}

      <SectionHeader title="Extend your plan" />
      <Text style={[Type.caption, { color: theme.secondaryText, marginTop: -4, marginBottom: 12 }]}>
        Paying early stacks on top of your remaining days — you never lose time.
      </Text>

      {sub.plans.map((plan) => {
        const best = plan.id === 'yearly';
        const perMonth = Math.round(plan.price_inr / (plan.days / 30));
        return (
          <Card key={plan.id} style={[styles.plan, best && { borderWidth: 1.5, borderColor: theme.primary }]}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[Type.headline, { color: theme.text }]}>{plan.name}</Text>
                {best ? <StatusPill label="Best value" tone="accent" /> : null}
              </View>
              <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>
                {plan.days} days · ₹{perMonth.toLocaleString('en-IN')}/month
              </Text>
              <Text style={[Type.title2, { color: theme.text, marginTop: 8 }]}>
                ₹{plan.price_inr.toLocaleString('en-IN')}
              </Text>
            </View>
            <Button
              label="Pay"
              size="md"
              variant={best ? 'primary' : 'secondary'}
              disabled={!!sub.pending_verification}
              onPress={() => { setPayFor(plan); setUtr(''); setError(null); }}
            />
          </Card>
        );
      })}

      {history.length > 0 ? (
        <>
          <SectionHeader title="Payment history" />
          <ListGroup>
            {history.map((h) => (
              <ListRow
                key={h.id}
                icon="receipt-outline"
                iconTone={h.status === 'verified' ? 'accent' : h.status === 'rejected' ? 'danger' : 'warning'}
                title={`₹${h.amount_inr.toLocaleString('en-IN')} · ${h.days} days`}
                subtitle={`Ref ${h.utr} · ${fmtDate(h.submitted_at)}${h.review_note ? ` · ${h.review_note}` : ''}`}
                right={
                  <StatusPill
                    label={h.status}
                    tone={h.status === 'verified' ? 'accent' : h.status === 'rejected' ? 'danger' : 'warning'}
                  />
                }
              />
            ))}
          </ListGroup>
        </>
      ) : null}

      <Sheet
        visible={!!payFor}
        onClose={() => setPayFor(null)}
        title={`Pay ₹${payFor?.price_inr.toLocaleString('en-IN') ?? ''}`}
        subtitle={payFor ? `${payFor.name} · ${payFor.days} days of GymSync` : undefined}
        footer={<Button label="I’ve paid" icon="checkmark" onPress={submit} loading={submitting} />}
      >
        <View style={styles.steps}>
          <Step n={1} text="Pay the exact amount to the UPI ID below." />
          <Step n={2} text="Copy the reference / UTR number from your UPI app." />
          <Step n={3} text="Paste it here. Access extends immediately." />
        </View>

        {info?.qr_image_url ? (
          <Image source={{ uri: info.qr_image_url }} style={styles.qr} resizeMode="contain" />
        ) : null}

        {info?.upi_id ? (
          <>
            <FieldLabel>UPI ID</FieldLabel>
            <ListGroup style={{ backgroundColor: theme.inputBackground, marginBottom: 10 }}>
              <ListRow
                icon="wallet-outline"
                iconTone="accent"
                title={info.upi_id}
                subtitle={info.upi_name}
                right={Platform.OS === 'web'
                  ? <Button label={copied ? 'Copied' : 'Copy'} size="sm" variant="ghost" icon={copied ? 'checkmark' : 'copy-outline'} onPress={copyUpi} />
                  : undefined}
                chevron={false}
              />
            </ListGroup>
            {Platform.OS !== 'web' && payFor ? (
              <Button label="Open UPI app" icon="open-outline" variant="secondary" size="md"
                onPress={() => openUpiApp(payFor)} style={{ marginBottom: 14 }} />
            ) : null}
          </>
        ) : (
          <Banner tone="warning" icon="alert-circle" title="Payment details aren’t set up yet"
            body="Contact GymSync support to renew." />
        )}

        <TextField
          label="Reference / UTR number"
          icon="receipt-outline"
          value={utr}
          onChangeText={(t) => { setUtr(t.replace(/\s/g, '')); setError(null); }}
          placeholder="e.g. 432198765012"
          autoCapitalize="characters"
          error={error}
          hint="A reference that doesn’t match a real payment will be reversed."
        />
      </Sheet>
    </Screen>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNum, { backgroundColor: theme.primarySoft }]}>
        <Text style={[Type.micro, { color: theme.primary }]}>{n}</Text>
      </View>
      <Text style={[Type.caption, { color: theme.text, flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroTop: { flexDirection: 'row', gap: 8 },
  daysRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14 },
  track: { height: 8, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  steps: { gap: 10, marginBottom: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  qr: {
    width: 200, height: 200, alignSelf: 'center', marginBottom: 16,
    borderRadius: Radius.md, backgroundColor: '#FFFFFF',
  },
});
