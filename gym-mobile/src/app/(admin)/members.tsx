import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Attendance, MembershipRow, Profile } from '@/lib/api';
import {
  Avatar,
  Banner,
  Button,
  EmptyState,
  FilterChips,
  IconButton,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Screen,
  SearchField,
  Sheet,
  StatusPill,
  TextField,
  Type,
  type Tone,
} from '@/components/ui/kit';

type FilterKey = 'all' | 'expiring' | 'unpaid' | 'inactive';

const FILTERS: { key: FilterKey; label: string; blurb: string }[] = [
  { key: 'all', label: 'All', blurb: '' },
  { key: 'expiring', label: 'Expiring', blurb: 'Membership ends within 7 days' },
  { key: 'unpaid', label: 'No plan', blurb: 'No active membership on file' },
  { key: 'inactive', label: 'Inactive', blurb: 'No check-in in the last 14 days' },
];

const DAY = 86400000;

const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

export default function MembersScreen() {
  const { theme } = useAppTheme();
  const params = useLocalSearchParams<{ filter?: string; add?: string; t?: string }>();

  const [gymId, setGymId] = useState<string | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Profile | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const [me, rows, mems, att] = await Promise.all([
        Api.me().catch(() => null),
        Api.listMembers(),
        Api.listMemberships('all').catch(() => [] as MembershipRow[]),
        Api.gymAttendance(30).catch(() => [] as Attendance[]),
      ]);
      setGymId(me?.gym_id ?? null);
      setMembers(rows);
      setMemberships(mems ?? []);
      setAttendance(att ?? []);
      setError(null);
    } catch (e) {
      setError((e as Error)?.message ?? 'Could not load members');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // The dashboard links here with a fresh `t` each tap, so these re-run even
  // when the tab is already open with the same filter.
  useEffect(() => {
    if (params.add) setAddOpen(true);
  }, [params.add]);
  useEffect(() => {
    if (params.filter && FILTERS.some((f) => f.key === params.filter)) setFilter(params.filter as FilterKey);
  }, [params.filter, params.t]);

  const signals = useMemo(() => {
    const now = Date.now();
    const activeEnd = new Map<string, number>();
    const planName = new Map<string, string>();
    const lastSeen = new Map<string, number>();
    for (const m of memberships) {
      if (m.status !== 'active') continue;
      const end = new Date(m.end_date).getTime();
      if (end < now) continue;
      const prev = activeEnd.get(m.member_id);
      if (prev == null || end > prev) {
        activeEnd.set(m.member_id, end);
        if (m.plan_name) planName.set(m.member_id, m.plan_name);
      }
    }
    for (const a of attendance) {
      const t = new Date(a.checked_in_at).getTime();
      const prev = lastSeen.get(a.member_id);
      if (prev == null || t > prev) lastSeen.set(a.member_id, t);
    }
    return { activeEnd, planName, lastSeen, now };
  }, [memberships, attendance]);

  const matches = useCallback((m: Profile, f: FilterKey) => {
    const { activeEnd, lastSeen, now } = signals;
    if (f === 'all') return true;
    const end = activeEnd.get(m.id);
    if (f === 'expiring') return end != null && end - now <= 7 * DAY;
    if (f === 'unpaid') return end == null;
    const seen = lastSeen.get(m.id);
    return seen == null || now - seen > 14 * DAY;
  }, [signals]);

  const counts = useMemo(() => {
    const c: Record<FilterKey, number> = { all: 0, expiring: 0, unpaid: 0, inactive: 0 };
    for (const m of members) for (const f of FILTERS) if (matches(m, f.key)) c[f.key] += 1;
    return c;
  }, [members, matches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (!matches(m, filter)) return false;
      if (!q) return true;
      return (m.full_name ?? '').toLowerCase().includes(q) || (m.email ?? '').toLowerCase().includes(q);
    });
  }, [members, search, filter, matches]);

  const statusOf = (m: Profile): { label: string; tone: Tone } => {
    const end = signals.activeEnd.get(m.id);
    if (end == null) return { label: 'No plan', tone: 'neutral' };
    if (end - signals.now <= 7 * DAY) return { label: 'Expiring', tone: 'warning' };
    return { label: 'Active', tone: 'accent' };
  };

  const reason = (m: Profile) => {
    const end = signals.activeEnd.get(m.id);
    const seen = signals.lastSeen.get(m.id);
    if (filter === 'expiring' && end != null) {
      const d = Math.max(0, Math.ceil((end - signals.now) / DAY));
      return `Expires in ${d} day${d === 1 ? '' : 's'}`;
    }
    if (filter === 'inactive') {
      if (seen == null) return 'Never checked in';
      const d = Math.floor((signals.now - seen) / DAY);
      return `Last seen ${d} day${d === 1 ? '' : 's'} ago`;
    }
    return m.email ?? '';
  };

  const clearFormErr = (k: string) => setFormErrors((p) => (p[k] ? { ...p, [k]: '' } : p));

  const addMember = async () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Enter the full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    if (phone.trim() && !/^\+?\d{7,15}$/.test(phone.trim())) next.phone = 'Enter a valid phone number.';
    setFormErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await Api.createMember({
        email: email.trim(),
        password,
        full_name: name.trim(),
        phone: phone.trim() || undefined,
      });
      setMembers((prev) => [created, ...prev]);
      setName(''); setEmail(''); setPassword(''); setPhone(''); setFormErrors({});
      setAddOpen(false);
      setNotice(`Invite sent to ${created.email}. They can sign in once they confirm their email.`);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : (e as Error).message;
      if (/already exists/i.test(msg)) setFormErrors({ email: msg });
      else setFormErrors({ form: msg || 'Could not add member. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const checkInSelected = async () => {
    if (!selected || !gymId) return;
    setCheckingIn(true);
    try {
      const row = await Api.manualCheckIn(gymId, selected.id);
      setAttendance((prev) => [row, ...prev.filter((a) => a.id !== row.id)]);
      setNotice(`${selected.full_name || selected.email} checked in.`);
      setSelected(null);
    } catch (e) {
      setNotice(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setCheckingIn(false);
    }
  };

  const activeFilter = FILTERS.find((f) => f.key === filter)!;
  const sel = selected;
  const selEnd = sel ? signals.activeEnd.get(sel.id) : undefined;
  const selSeen = sel ? signals.lastSeen.get(sel.id) : undefined;
  const selInToday = selSeen != null && new Date(selSeen).toDateString() === new Date().toDateString();

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader
        title="Members"
        subtitle={`${members.length} in your gym`}
        right={<IconButton icon="add" accent onPress={() => setAddOpen(true)} accessibilityLabel="Add member" />}
      />

      {notice ? <Banner tone="accent" icon="checkmark-circle" title={notice} onPress={() => setNotice(null)} /> : null}

      <SearchField value={search} onChangeText={setSearch} placeholder="Search name or email" />

      <FilterChips
        options={FILTERS.map((f) => ({ key: f.key, label: `${f.label} · ${counts[f.key]}` }))}
        value={filter}
        onChange={setFilter}
      />
      {activeFilter.blurb ? (
        <Text style={[Type.caption, { color: theme.secondaryText, marginTop: -4, marginBottom: 12 }]}>
          {activeFilter.blurb}
        </Text>
      ) : null}

      {loading ? (
        <Loading />
      ) : error ? (
        <EmptyState icon="cloud-offline-outline" title="Couldn’t load members" body={error}
          action={<Button label="Try again" variant="secondary" onPress={load} />} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={filter === 'all' && !search ? 'people-outline' : 'checkmark-done-outline'}
          title={search ? 'No matches' : filter === 'all' ? 'No members yet' : 'Nothing to flag'}
          body={
            search
              ? 'Try a different name or email.'
              : filter === 'all'
              ? 'Add your first member — they’ll get an email to set up their account.'
              : 'No members match this filter right now.'
          }
          action={filter === 'all' && !search
            ? <Button label="Add member" icon="add" onPress={() => setAddOpen(true)} />
            : undefined}
        />
      ) : (
        <ListGroup>
          {filtered.map((m) => {
            const st = statusOf(m);
            return (
              <ListRow
                key={m.id}
                leading={<Avatar name={m.full_name || m.email} />}
                title={m.full_name || 'Unnamed member'}
                subtitle={reason(m)}
                right={<StatusPill label={st.label} tone={st.tone} />}
                onPress={() => setSelected(m)}
              />
            );
          })}
        </ListGroup>
      )}

      {/* Member detail */}
      <Sheet
        visible={!!sel}
        onClose={() => setSelected(null)}
        title={sel?.full_name || 'Member'}
        subtitle={sel?.email ?? undefined}
        footer={
          <Button
            label={selInToday ? 'Already checked in today' : 'Check in now'}
            icon="log-in-outline"
            onPress={checkInSelected}
            loading={checkingIn}
            disabled={selInToday || !gymId}
          />
        }
      >
        <ListGroup style={{ backgroundColor: theme.elevated, marginBottom: 8 }}>
          <ListRow icon="call-outline" title="Phone" subtitle={sel?.phone || 'Not added'} />
          <ListRow
            icon="card-outline"
            iconTone={selEnd ? 'accent' : 'neutral'}
            title={selEnd ? signals.planName.get(sel!.id) ?? 'Active plan' : 'No active plan'}
            subtitle={selEnd ? `Valid until ${fmtDate(selEnd)}` : 'Not subscribed, or their plan lapsed'}
          />
          <ListRow
            icon="pulse-outline"
            title="Last check-in"
            subtitle={selSeen ? fmtDate(selSeen) : 'No check-ins in the last 30 days'}
          />
        </ListGroup>
      </Sheet>

      {/* Add member */}
      <Sheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add member"
        subtitle="They’ll get an email to confirm, then sign in with this password."
        footer={<Button label="Add member" icon="person-add-outline" onPress={addMember} loading={saving} />}
      >
        <TextField label="Full name" icon="person-outline" value={name} autoCapitalize="words"
          onChangeText={(t) => { setName(t); clearFormErr('name'); }} placeholder="e.g. Priya Sharma"
          error={formErrors.name} />
        <TextField label="Email" icon="mail-outline" value={email} autoCapitalize="none"
          keyboardType="email-address" onChangeText={(t) => { setEmail(t); clearFormErr('email'); }}
          placeholder="member@example.com" error={formErrors.email} />
        <TextField label="Temporary password" icon="lock-closed-outline" value={password} secureTextEntry
          onChangeText={(t) => { setPassword(t); clearFormErr('password'); }}
          placeholder="At least 8 characters" error={formErrors.password}
          hint="Share it with them privately. They can change it after signing in." />
        <TextField label="Phone · optional" icon="call-outline" value={phone} keyboardType="phone-pad"
          onChangeText={(t) => { setPhone(t); clearFormErr('phone'); }} placeholder="+91…"
          error={formErrors.phone} />
        {formErrors.form ? (
          <View style={{ marginBottom: 4 }}>
            <Banner tone="danger" icon="alert-circle" title={formErrors.form} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
