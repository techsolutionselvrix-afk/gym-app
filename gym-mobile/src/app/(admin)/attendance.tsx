import { useCallback, useMemo, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Attendance, Profile } from '@/lib/api';
import {
  Avatar,
  Banner,
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Row,
  Screen,
  SearchField,
  Segmented,
  StatTile,
  Type,
} from '@/components/ui/kit';

type Tab = 'in' | 'out';

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

const duration = (fromIso: string, toIso?: string | null) => {
  const ms = (toIso ? new Date(toIso).getTime() : Date.now()) - new Date(fromIso).getTime();
  const mins = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins}m`;
};

export default function OwnerAttendanceScreen() {
  const { theme } = useAppTheme();
  const [gymId, setGymId] = useState<string | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [rows, setRows] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('in');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [me, m, att] = await Promise.all([
      Api.me().catch(() => null),
      Api.listMembers().catch(() => [] as Profile[]),
      Api.gymAttendance(1).catch(() => [] as Attendance[]),
    ]);
    setGymId(me?.gym_id ?? null);
    setMembers(m ?? []);
    setRows(att ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const today = useMemo(() => {
    const key = new Date().toDateString();
    // Latest visit per member today.
    const byMember = new Map<string, Attendance>();
    for (const r of rows) {
      if (new Date(r.checked_in_at).toDateString() !== key) continue;
      const prev = byMember.get(r.member_id);
      if (!prev || r.checked_in_at > prev.checked_in_at) byMember.set(r.member_id, r);
    }
    return byMember;
  }, [rows]);

  const nameOf = useMemo(() => {
    const m = new Map(members.map((p) => [p.id, p.full_name || p.email || 'Member']));
    return (id: string) => m.get(id) ?? 'Member';
  }, [members]);

  const onFloor = [...today.values()].filter((r) => !r.checked_out_at).length;
  const q = search.trim().toLowerCase();
  const match = (label: string) => !q || label.toLowerCase().includes(q);

  const inList = [...today.values()]
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .filter((r) => match(nameOf(r.member_id)));
  const outList = members
    .filter((m) => !today.has(m.id))
    .filter((m) => match(m.full_name || m.email || ''));

  const checkIn = async (member: Profile) => {
    if (!gymId) return;
    setBusyId(member.id);
    setError(null);
    try {
      const row = await Api.manualCheckIn(gymId, member.id);
      setRows((prev) => [row, ...prev.filter((r) => r.id !== row.id)]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const checkOut = async (r: Attendance) => {
    setBusyId(r.member_id);
    setError(null);
    try {
      const row = await Api.checkOut(r.id);
      setRows((prev) => prev.map((x) => (x.id === row.id ? row : x)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader title="Attendance" subtitle={dateLabel} />

      <Row style={{ marginBottom: 12 }}>
        <StatTile icon="log-in-outline" value={today.size} label="Checked in today" />
        <StatTile icon="barbell-outline" value={onFloor} label="On the floor now" />
      </Row>

      {error ? <Banner tone="danger" icon="alert-circle" title={error} onPress={() => setError(null)} /> : null}

      <Segmented
        options={[
          { key: 'in', label: 'Checked in', count: today.size },
          { key: 'out', label: 'Not in yet', count: Math.max(0, members.length - today.size) },
        ]}
        value={tab}
        onChange={setTab}
      />
      <SearchField value={search} onChangeText={setSearch} placeholder="Search members" />

      {loading ? (
        <Loading />
      ) : tab === 'in' ? (
        inList.length === 0 ? (
          <EmptyState
            icon="log-in-outline"
            title={q ? 'No matches' : 'No check-ins yet today'}
            body={q ? 'Try a different name.' : 'Members appear here when they scan in, or when you check them in from “Not in yet”.'}
          />
        ) : (
          <ListGroup>
            {inList.map((r) => {
              const open = !r.checked_out_at;
              return (
                <ListRow
                  key={r.id}
                  leading={<Avatar name={nameOf(r.member_id)} accent={open} />}
                  title={nameOf(r.member_id)}
                  subtitle={
                    `In ${fmtTime(r.checked_in_at)} · ${r.method === 'manual' ? 'Front desk' : 'QR'}` +
                    (open ? ` · ${duration(r.checked_in_at)} so far` : ` · ${duration(r.checked_in_at, r.checked_out_at)}`)
                  }
                  right={
                    open ? (
                      <Button label="Check out" size="sm" variant="secondary"
                        loading={busyId === r.member_id} onPress={() => checkOut(r)} />
                    ) : (
                      <Text style={[Type.micro, { color: theme.secondaryText }]}>LEFT {fmtTime(r.checked_out_at!)}</Text>
                    )
                  }
                />
              );
            })}
          </ListGroup>
        )
      ) : outList.length === 0 ? (
        <EmptyState
          icon="checkmark-done-outline"
          title={q ? 'No matches' : members.length ? 'Everyone’s been in today' : 'No members yet'}
          body={q ? 'Try a different name.' : undefined}
        />
      ) : (
        <ListGroup>
          {outList.map((m) => (
            <ListRow
              key={m.id}
              leading={<Avatar name={m.full_name || m.email} />}
              title={m.full_name || 'Unnamed member'}
              subtitle={m.email ?? undefined}
              right={
                <Button label="Check in" size="sm" icon="log-in-outline"
                  loading={busyId === m.id} disabled={!gymId} onPress={() => checkIn(m)} />
              }
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
