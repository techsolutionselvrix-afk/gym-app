import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, MembershipRow } from '@/lib/api';
import {
  Avatar,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  Row,
  Screen,
  Segmented,
  StatTile,
  StatusPill,
  TopBar,
  Type,
} from '@/components/ui/kit';

type Tab = 'active' | 'expired' | 'all';

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const money = (r: MembershipRow) => {
  if (r.plan_price_cents == null) return '—';
  const sym = r.plan_currency === 'INR' ? '₹' : `${r.plan_currency ?? ''} `;
  return `${sym}${(r.plan_price_cents / 100).toLocaleString('en-IN')}`;
};

export default function RenewalsScreen() {
  const { theme } = useAppTheme();
  const [tab, setTab] = useState<Tab>('active');
  const [rows, setRows] = useState<MembershipRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (status: Tab) => {
    setLoading(true);
    const data = await Api.listMemberships(status).catch(() => [] as MembershipRow[]);
    setRows(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(tab); }, [tab, load]);

  const revenue = useMemo(
    () => rows.filter((r) => r.status === 'active').reduce((sum, r) => sum + (r.plan_price_cents ?? 0), 0) / 100,
    [rows],
  );

  return (
    <Screen>
      <TopBar title="Renewals" backTo="/(admin)/more" />

      <Row style={{ marginBottom: 14 }}>
        <StatTile icon="checkmark-circle-outline" value={rows.filter((r) => r.status === 'active').length}
          label="Active in view" />
        <StatTile icon="cash-outline" value={`₹${revenue.toLocaleString('en-IN')}`} label="Active plan value" />
      </Row>

      <Segmented
        options={[
          { key: 'active', label: 'Active' },
          { key: 'expired', label: 'Expired' },
          { key: 'all', label: 'All' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="refresh-outline"
          title="No memberships here"
          body="When members subscribe or renew, they show up in this list."
        />
      ) : (
        <ListGroup>
          {rows.map((r) => (
            <ListRow
              key={r.id}
              leading={<Avatar name={r.member_name || r.member_email} />}
              title={r.member_name || r.member_email || 'Unnamed member'}
              subtitle={`${r.plan_name ?? 'Plan'} · ${fmtDate(r.start_date)} → ${fmtDate(r.end_date)}`}
              right={
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={[Type.callout, { color: theme.text }]}>{money(r)}</Text>
                  <StatusPill label={r.status} tone={r.status === 'active' ? 'accent' : 'neutral'} />
                </View>
              }
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
