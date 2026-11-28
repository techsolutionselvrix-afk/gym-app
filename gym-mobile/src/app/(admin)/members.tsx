import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Api, ApiError, Attendance, MembershipRow, Profile } from '@/lib/api';

type FilterKey = 'all' | 'expiring' | 'unpaid' | 'inactive';

const FILTER_LABEL: Record<FilterKey, string> = {
  all: 'All members',
  expiring: 'Expiring soon',
  unpaid: 'No active plan',
  inactive: 'Inactive',
};

const FILTER_BLURB: Record<FilterKey, string> = {
  all: '',
  expiring: 'Membership ends within 10 days',
  unpaid: 'No active membership on file',
  inactive: 'No check-in in the last 14 days',
};

const DAY = 86400000;

export default function MembersScreen() {
  const { theme } = useAppTheme();
  const params = useLocalSearchParams<{ filter?: string }>();
  const initialFilter = (['expiring', 'unpaid', 'inactive'] as const).includes(params.filter as any)
    ? (params.filter as FilterKey)
    : 'all';

  const [members, setMembers] = useState<Profile[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [filter, setFilter] = useState<FilterKey>(initialFilter);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      Api.listMembers(),
      Api.listMemberships('all').catch(() => [] as MembershipRow[]),
      Api.gymAttendance(30).catch(() => [] as Attendance[]),
    ])
      .then(([rows, mems, att]) => {
        if (!active) return;
        setMembers(rows);
        setMemberships(mems ?? []);
        setAttendance(att ?? []);
        setError(null);
      })
      .catch((e: any) => { if (active) setError(e?.message ?? 'Could not load members'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => { load(); }, [load]);

  const addMember = async () => {
    if (!name.trim() || !email.trim() || password.length < 8) {
      return Alert.alert('Missing details', 'Enter name, a valid email, and a password of at least 8 characters.');
    }
    setSaving(true);
    try {
      const created = await Api.createMember({
        email: email.trim(),
        password,
        full_name: name.trim(),
        phone: phone.trim() || undefined,
      });
      setMembers((prev) => [created, ...prev]);
      setName(''); setEmail(''); setPassword(''); setPhone('');
      setModalOpen(false);
      Alert.alert(
        'Member added',
        `A confirmation email was sent to ${created.email}. They can log in after confirming.`,
      );
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : (e as Error).message;
      Alert.alert('Could not add member', msg || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Per-member signals used by the Red List filters.
  const signals = useMemo(() => {
    const now = Date.now();
    const activeEnd = new Map<string, number>();   // member -> latest active end date
    const lastSeen = new Map<string, number>();    // member -> last check-in

    for (const m of memberships) {
      if (m.status !== 'active') continue;
      const end = new Date(m.end_date).getTime();
      if (end < now) continue;
      const prev = activeEnd.get(m.member_id);
      if (prev == null || end > prev) activeEnd.set(m.member_id, end);
    }
    for (const a of attendance) {
      const t = new Date(a.checked_in_at).getTime();
      const prev = lastSeen.get(a.member_id);
      if (prev == null || t > prev) lastSeen.set(a.member_id, t);
    }
    return { activeEnd, lastSeen, now };
  }, [memberships, attendance]);

  const matchesFilter = useCallback((m: Profile) => {
    const { activeEnd, lastSeen, now } = signals;
    if (filter === 'all') return true;
    if (filter === 'expiring') {
      const end = activeEnd.get(m.id);
      return end != null && end - now <= 10 * DAY;
    }
    if (filter === 'unpaid') {
      return !activeEnd.has(m.id);
    }
    // inactive: never checked in, or not in the last 14 days
    const seen = lastSeen.get(m.id);
    return seen == null || now - seen > 14 * DAY;
  }, [filter, signals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (!matchesFilter(m)) return false;
      if (!q) return true;
      return (
        (m.full_name ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [members, search, matchesFilter]);

  const describe = (m: Profile) => {
    const end = signals.activeEnd.get(m.id);
    const seen = signals.lastSeen.get(m.id);
    if (filter === 'expiring' && end != null) {
      const days = Math.max(0, Math.ceil((end - signals.now) / DAY));
      return `Expires in ${days} day${days === 1 ? '' : 's'}`;
    }
    if (filter === 'unpaid') return 'No active membership';
    if (filter === 'inactive') {
      if (seen == null) return 'Never checked in';
      const days = Math.floor((signals.now - seen) / DAY);
      return `Last seen ${days} day${days === 1 ? '' : 's'} ago`;
    }
    return null;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Members</Text>
            <Text style={[styles.subtitle, { color: theme.secondaryText }]}>
              Manage your gym members
            </Text>
          </View>
          <Pressable
            style={[styles.addButton, { backgroundColor: theme.primary }]}
            onPress={() => setModalOpen(true)}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add</Text>
          </Pressable>
        </View>

        <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="search-outline" size={20} color={theme.secondaryText} />
          <TextInput
            placeholder="Search members..."
            placeholderTextColor={theme.secondaryText}
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, marginLeft: 10, color: theme.text, fontSize: 14 }}
          />
        </View>

        <View style={[styles.statsCard, { backgroundColor: theme.card }]}>
          <Ionicons name="people-outline" size={28} color={theme.primary} />
          <View style={{ marginLeft: 15 }}>
            <Text style={[styles.count, { color: theme.text }]}>{members.length}</Text>
            <Text style={{ color: theme.secondaryText }}>Total Members</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(['all', 'expiring', 'unpaid', 'inactive'] as FilterKey[]).map((k) => {
            const on = filter === k;
            return (
              <Pressable
                key={k}
                onPress={() => setFilter(k)}
                style={[styles.chip, {
                  backgroundColor: on ? theme.primary : theme.card,
                  borderColor: on ? theme.primary : theme.border,
                }]}
              >
                <Text style={{
                  color: on ? theme.background : theme.text,
                  fontSize: 12, fontWeight: '700',
                }}>
                  {FILTER_LABEL[k]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{FILTER_LABEL[filter]}</Text>
          <Text style={{ color: theme.secondaryText }}>{filtered.length} members</Text>
        </View>

        {filter !== 'all' && (
          <Text style={{ color: theme.secondaryText, fontSize: 12, marginBottom: 12, marginTop: -6 }}>
            {FILTER_BLURB[filter]}
          </Text>
        )}

        {loading ? (
          <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="warning-outline" size={40} color="#DC4545" />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Could not load</Text>
            <Text style={[styles.emptySubtitle, { color: theme.secondaryText }]}>{error}</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="people-outline" size={45} color={theme.secondaryText} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {filter === 'all' ? 'No members yet' : 'Nothing to flag'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.secondaryText }]}>
              {filter === 'all'
                ? 'Tap Add to create your first member — they get an email to confirm their account.'
                : `No members match "${FILTER_LABEL[filter]}" right now.`}
            </Text>
          </View>
        ) : (
          filtered.map((m) => (
            <View
              key={m.id}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 14,
                padding: 14, borderRadius: 14, borderWidth: 1,
                borderColor: theme.border, backgroundColor: theme.card, marginBottom: 10,
              }}
            >
              <View style={{
                width: 42, height: 42, borderRadius: 21, backgroundColor: theme.inputBackground,
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Text style={{ color: theme.primary, fontWeight: '800' }}>
                  {(m.full_name || m.email || '?').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                  {m.full_name || 'Unnamed'}
                </Text>
                <Text style={{ color: theme.secondaryText, fontSize: 12 }}>
                  {m.email ?? '—'}{m.phone ? ` · ${m.phone}` : ''}
                </Text>
                {describe(m) && (
                  <Text style={{ color: '#B45309', fontSize: 11, fontWeight: '700', marginTop: 4 }}>
                    {describe(m)}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.secondaryText} />
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Add Member</Text>
            <Text style={[styles.hint, { color: theme.secondaryText }]}>
              Supabase sends a confirmation email automatically. The member can log in after confirming.
            </Text>

            <Text style={[styles.label, { color: theme.text }]}>Full name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Priya Sharma"
              placeholderTextColor={theme.secondaryText}
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.inputBackground }]}
            />

            <Text style={[styles.label, { color: theme.text }]}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="member@example.com"
              placeholderTextColor={theme.secondaryText}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.inputBackground }]}
            />

            <Text style={[styles.label, { color: theme.text }]}>Password (min 8 chars)</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Temporary password"
              placeholderTextColor={theme.secondaryText}
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.inputBackground }]}
            />

            <Text style={[styles.label, { color: theme.text }]}>Phone (optional)</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+91…"
              placeholderTextColor={theme.secondaryText}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.inputBackground }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Pressable
                onPress={() => setModalOpen(false)}
                style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
              >
                <Text style={{ color: theme.text, fontWeight: '700' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={addMember}
                disabled={saving}
                style={[styles.btn, { backgroundColor: theme.primary, opacity: saving ? 0.6 : 1 }]}
              >
                <Text style={{ color: theme.background, fontWeight: '800' }}>
                  {saving ? 'Adding…' : 'Add Member'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
    marginBottom: 25,
  },
  title: { fontSize: 26, fontWeight: 'bold' },
  subtitle: { fontSize: 13, marginTop: 5 },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addButtonText: { color: '#FFFFFF', fontWeight: '600', marginLeft: 5 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', padding: 15,
    borderRadius: 12, borderWidth: 1, marginBottom: 20,
  },
  statsCard: {
    flexDirection: 'row', alignItems: 'center', padding: 20,
    borderRadius: 14, marginBottom: 25,
  },
  count: { fontSize: 24, fontWeight: 'bold' },
  chipRow: { gap: 8, paddingBottom: 18 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 15,
  },
  sectionTitle: { fontSize: 18, fontWeight: 'bold' },
  emptyCard: {
    alignItems: 'center', justifyContent: 'center',
    padding: 35, borderRadius: 14, borderWidth: 1,
  },
  emptyTitle: { fontSize: 17, fontWeight: 'bold', marginTop: 15 },
  emptySubtitle: { fontSize: 13, marginTop: 7, textAlign: 'center' },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 22,
  },
  modalCard: { borderRadius: 18, borderWidth: 1, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  hint: { fontSize: 12, lineHeight: 17, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    height: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14,
  },
  btn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 11,
  },
});
