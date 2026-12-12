import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, MembershipRow, Plan } from '@/lib/api';
import { showConfirm } from '@/components/ConfirmDialog';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Loading,
  PageHeader,
  Screen,
  SectionHeader,
  StatusPill,
  Type,
} from '@/components/ui/kit';

const DAY = 86400000;

const money = (cents: number, currency?: string | null) =>
  `${currency === 'INR' || !currency ? '₹' : `${currency} `}${(cents / 100).toLocaleString('en-IN')}`;

const durationLabel = (days: number) => {
  if (days === 30) return '1 month';
  if (days === 90) return '3 months';
  if (days === 180) return '6 months';
  if (days === 365) return '12 months';
  if (days % 30 === 0) return `${days / 30} months`;
  return `${days} days`;
};

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function MemberPlanScreen() {
  const { theme } = useAppTheme();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'accent' | 'danger'; text: string } | null>(null);

  const load = useCallback(async () => {
    const [pl, ms] = await Promise.all([
      Api.listPlans().catch(() => [] as Plan[]),
      Api.myMemberships().catch(() => [] as MembershipRow[]),
    ]);
    setPlans(pl ?? []);
    setMemberships(ms ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const now = Date.now();
  const active = memberships
    .filter((m) => m.status === 'active' && new Date(`${m.end_date}T23:59:59`).getTime() >= now)
    .sort((a, b) => b.end_date.localeCompare(a.end_date))[0];
  const daysLeft = active ? Math.max(0, Math.ceil((new Date(`${active.end_date}T23:59:59`).getTime() - now) / DAY)) : null;
  const totalDays = active
    ? Math.max(1, Math.round((new Date(active.end_date).getTime() - new Date(active.start_date).getTime()) / DAY))
    : 1;
  const renewSoon = daysLeft != null && daysLeft <= 10;

  const subscribe = (plan: Plan) => {
    showConfirm({
      title: active ? `Renew with ${plan.name}?` : `Start ${plan.name}?`,
      message: `${money(plan.price_cents, plan.currency)} for ${durationLabel(plan.duration_days)}.` +
        (active ? ' It starts when your current plan ends, so you don’t lose any days.' : ' It starts today.'),
      confirmText: active ? 'Renew' : 'Subscribe',
      onConfirm: async () => {
        setBusyId(plan.id);
        setNotice(null);
        try {
          await Api.subscribe(plan.id);
          setNotice({
            tone: 'accent',
            text: active
              ? `Renewed — ${durationLabel(plan.duration_days)} added to your plan.`
              : `You’re in! ${plan.name} starts today.`,
          });
          await load();
        } catch (e) {
          setNotice({ tone: 'danger', text: e instanceof ApiError ? e.message : (e as Error).message });
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader title="Your plan" subtitle="Membership and renewals" />

      {notice ? (
        <Banner tone={notice.tone} icon={notice.tone === 'accent' ? 'checkmark-circle' : 'alert-circle'}
          title={notice.text} onPress={() => setNotice(null)} />
      ) : null}

      {loading ? (
        <Loading />
      ) : (
        <>
          {active ? (
            <Card style={[styles.hero, { backgroundColor: renewSoon ? theme.warningSurface : theme.primary }]}>
              <View style={styles.heroTop}>
                <Text style={[Type.micro, { color: renewSoon ? theme.warning : theme.onPrimary, opacity: 0.85 }]}>
                  CURRENT PLAN
                </Text>
                {renewSoon ? <StatusPill label="Renew soon" tone="warning" /> : null}
              </View>
              <Text style={[Type.title2, { color: renewSoon ? theme.text : theme.onPrimary, marginTop: 6 }]}>
                {active.plan_name ?? 'Membership'}
              </Text>
              <View style={styles.daysRow}>
                <Text style={[Type.display, { color: renewSoon ? theme.text : theme.onPrimary }]}>{daysLeft}</Text>
                <Text style={[Type.headline, { color: renewSoon ? theme.secondaryText : theme.onPrimary, opacity: 0.8, marginBottom: 10 }]}>
                  days left
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: renewSoon ? theme.elevated : 'rgba(0,0,0,0.14)' }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.max(3, Math.min(100, ((daysLeft ?? 0) / totalDays) * 100))}%`,
                      backgroundColor: renewSoon ? theme.warning : theme.onPrimary,
                    },
                  ]}
                />
              </View>
              <Text style={[Type.caption, { color: renewSoon ? theme.secondaryText : theme.onPrimary, opacity: 0.85, marginTop: 10 }]}>
                {fmtDate(active.start_date)} → {fmtDate(active.end_date)}
              </Text>
            </Card>
          ) : (
            <Card style={[styles.hero, { alignItems: 'flex-start' }]}>
              <StatusPill label="No active plan" tone="neutral" />
              <Text style={[Type.title2, { color: theme.text, marginTop: 12 }]}>Pick a plan to get started</Text>
              <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 4 }]}>
                Choose one below. It starts the day you subscribe.
              </Text>
            </Card>
          )}

          <SectionHeader title={active ? 'Renew or switch' : 'Plans'} />
          {active ? (
            <Text style={[Type.caption, { color: theme.secondaryText, marginTop: -4, marginBottom: 12 }]}>
              Renewing early adds time after your current plan — you never lose days.
            </Text>
          ) : null}

          {plans.length === 0 ? (
            <EmptyState icon="pricetags-outline" title="No plans available yet"
              body="Your gym hasn’t published any plans. Check back soon or ask at the front desk." />
          ) : (
            plans.map((p) => {
              const months = p.duration_days / 30;
              const perMonth = months >= 2 ? Math.round(p.price_cents / months) : null;
              return (
                <Card key={p.id} style={styles.plan}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[Type.headline, { color: theme.text }]} numberOfLines={1}>{p.name}</Text>
                    <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>
                      {durationLabel(p.duration_days)}
                      {perMonth ? ` · ${money(perMonth, p.currency)}/month` : ''}
                    </Text>
                    <Text style={[Type.title2, { color: theme.text, marginTop: 8 }]}>{money(p.price_cents, p.currency)}</Text>
                  </View>
                  <Button
                    label={active ? 'Renew' : 'Subscribe'}
                    size="md"
                    variant={active ? 'secondary' : 'primary'}
                    loading={busyId === p.id}
                    onPress={() => subscribe(p)}
                  />
                </Card>
              );
            })
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, marginBottom: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  daysRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 },
  track: { height: 8, borderRadius: 4, marginTop: 12, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
});
