import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, Gym, PaymentRequest } from '@/lib/api';
import {
  Avatar,
  Columns,
  Banner,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Row,
  Screen,
  SectionHeader,
  StatTile,
  StatusPill,
} from '@/components/ui/kit';

const DAY = 86400000;
const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function SuperAdminOverview() {
  const { theme } = useAppTheme();
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [g, p] = await Promise.all([
      Api.listGyms().catch(() => [] as Gym[]),
      Api.allPayments().catch(() => [] as PaymentRequest[]),
    ]);
    setGyms(g ?? []);
    setPayments(p ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const s = useMemo(() => {
    const now = Date.now();
    const pending = payments.filter((p) => p.status === 'pending');
    const revenue = payments.filter((p) => p.status === 'verified').reduce((a, p) => a + p.amount_inr, 0);
    const lapsing = gyms
      .filter((g) => g.subscription_ends_at)
      .map((g) => ({ g, left: Math.ceil((new Date(g.subscription_ends_at!).getTime() - now) / DAY) }))
      .filter(({ left }) => left <= 7)
      .sort((a, b) => a.left - b.left);
    return {
      active: gyms.filter((g) => g.status === 'active').length,
      trial: gyms.filter((g) => g.status === 'trial').length,
      suspended: gyms.filter((g) => g.status === 'suspended').length,
      pending,
      revenue,
      lapsing,
    };
  }, [gyms, payments]);

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader eyebrow="GymSync admin" title="Overview" subtitle="Every gym on the platform" />

      {loading ? (
        <Loading />
      ) : (
        <>
          {s.pending.length > 0 ? (
            <Banner
              tone="warning"
              icon="hourglass-outline"
              title={`${s.pending.length} payment${s.pending.length === 1 ? '' : 's'} waiting for you to verify`}
              body="Owners already have access — match the UTRs against your bank statement."
              action="REVIEW"
              onPress={() => router.push('/(super-admin)/billing' as any)}
            />
          ) : null}

          <Columns>
            <Row>
              <StatTile icon="business-outline" value={gyms.length} label="Gyms"
                onPress={() => router.push('/(super-admin)/gyms' as any)} />
              <StatTile icon="cash-outline" value={`₹${s.revenue.toLocaleString('en-IN')}`} label="Verified revenue"
                onPress={() => router.push('/(super-admin)/billing' as any)} />
            </Row>
            <Row>
              <StatTile icon="checkmark-circle-outline" value={s.active} label="Active" />
              <StatTile icon="time-outline" value={s.trial} label="On trial" valueColor={s.trial ? theme.warning : undefined} />
              <StatTile icon="ban-outline" value={s.suspended} label="Suspended" valueColor={s.suspended ? theme.danger : undefined} />
            </Row>
          </Columns>

          <SectionHeader title="Subscriptions ending soon" />
          {s.lapsing.length === 0 ? (
            <EmptyState icon="checkmark-done-outline" title="Nothing lapsing this week"
              body="Gyms whose GymSync subscription ends within 7 days show up here." />
          ) : (
            <ListGroup style={{ marginBottom: 18 }}>
              {s.lapsing.map(({ g, left }) => (
                <ListRow
                  key={g.id}
                  leading={<Avatar name={g.name} />}
                  title={g.name}
                  subtitle={`Ends ${fmtDate(g.subscription_ends_at)}`}
                  right={<StatusPill label={left <= 0 ? 'Expired' : `${left}d left`} tone={left <= 0 ? 'danger' : 'warning'} />}
                  onPress={() => router.push('/(super-admin)/gyms' as any)}
                />
              ))}
            </ListGroup>
          )}

          <SectionHeader title="Newest gyms" />
          {gyms.length === 0 ? (
            <EmptyState icon="business-outline" title="No gyms yet"
              body="Gyms appear here as owners sign up and create them." />
          ) : (
            <ListGroup>
              {[...gyms]
                .sort((a, b) => ((b as any).created_at ?? '').localeCompare((a as any).created_at ?? ''))
                .slice(0, 5)
                .map((g) => (
                  <ListRow
                    key={g.id}
                    leading={<Avatar name={g.name} />}
                    title={g.name}
                    subtitle={g.email || 'No contact email'}
                    right={<StatusPill label={g.status} tone={g.status === 'active' ? 'accent' : g.status === 'trial' ? 'warning' : 'danger'} />}
                    onPress={() => router.push('/(super-admin)/gyms' as any)}
                  />
                ))}
            </ListGroup>
          )}
        </>
      )}
    </Screen>
  );
}
