import { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useResponsiveLayout } from '@/lib/layout';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import {
  Api,
  AppSubscription,
  Attendance,
  Gym,
  MembershipRow,
  Profile,
} from '@/lib/api';
import {
  ActionTile,
  Card,
  IconButton,
  IconWell,
  PrimaryButton,
  Screen,
  Columns,
  StatTile,
} from '@/components/ui/kit';

const DAY = 86400000;

export default function OwnerDashboard() {
  const { wide } = useResponsiveLayout();
  const { theme } = useAppTheme();
  const [gym, setGym] = useState<Gym | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [sub, setSub] = useState<AppSubscription | null>(null);

  // Reload whenever the tab regains focus, so counts reflect what the owner
  // just did on another screen (added a member, recorded a renewal).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const me = await Api.me().catch(() => null);
        const [g, m, ms, att, s] = await Promise.all([
          me?.gym_id ? Api.getGym(me.gym_id).catch(() => null) : Promise.resolve(null),
          Api.listMembers().catch(() => [] as Profile[]),
          Api.listMemberships('all').catch(() => [] as MembershipRow[]),
          Api.gymAttendance(30).catch(() => [] as Attendance[]),
          Api.getMyAppSubscription().catch(() => null),
        ]);
        if (!active) return;
        setGym(g);
        setMembers(m ?? []);
        setMemberships(ms ?? []);
        setAttendance(att ?? []);
        setSub(s);
      })();
      return () => { active = false; };
    }, []),
  );

  const counts = useMemo(() => {
    const now = Date.now();
    const activeEnd = new Map<string, number>();
    for (const m of memberships) {
      if (m.status !== 'active') continue;
      const end = new Date(m.end_date).getTime();
      if (end < now) continue;
      const prev = activeEnd.get(m.member_id);
      if (prev == null || end > prev) activeEnd.set(m.member_id, end);
    }
    const lastSeen = new Map<string, number>();
    for (const a of attendance) {
      const t = new Date(a.checked_in_at).getTime();
      const prev = lastSeen.get(a.member_id);
      if (prev == null || t > prev) lastSeen.set(a.member_id, t);
    }
    const today = new Date().toDateString();
    const checkedInToday = new Set(
      attendance
        .filter((a) => new Date(a.checked_in_at).toDateString() === today)
        .map((a) => a.member_id),
    ).size;

    let expiring = 0, noPlan = 0, inactive = 0;
    for (const m of members) {
      const end = activeEnd.get(m.id);
      if (end == null) noPlan += 1;
      else if (end - now <= 7 * DAY) expiring += 1;
      const seen = lastSeen.get(m.id);
      if (seen == null || now - seen > 14 * DAY) inactive += 1;
    }
    return { checkedInToday, expiring, noPlan, inactive };
  }, [members, memberships, attendance]);

  const subDays = sub?.days_remaining ?? null;
  const subUrgent = subDays != null && subDays <= 7;

  const redList = [
    {
      key: 'expiring',
      icon: 'time-outline' as const,
      title: 'Expiring soon',
      sub: `${counts.expiring} member${counts.expiring === 1 ? '' : 's'} · plan ends in ≤7 days`,
      count: counts.expiring,
      hot: true,
    },
    {
      key: 'unpaid',
      icon: 'card-outline' as const,
      title: 'No active plan',
      sub: `${counts.noPlan} member${counts.noPlan === 1 ? '' : 's'} · never subscribed or lapsed`,
      count: counts.noPlan,
      hot: false,
    },
    {
      key: 'inactive',
      icon: 'trending-down-outline' as const,
      title: 'Inactive',
      sub: `${counts.inactive} member${counts.inactive === 1 ? '' : 's'} · no check-in in 14 days`,
      count: counts.inactive,
      hot: false,
    },
  ];

  const addMember = (
    <PrimaryButton
      icon="add"
      label="Add member"
      onPress={() => router.push({ pathname: '/(admin)/members', params: { add: String(Date.now()) } } as any)}
    />
  );

  return (
    <Screen footer={wide ? undefined : addMember}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: theme.primary }]}>Gym owner</Text>
          <Text style={[styles.gymName, { color: theme.text }]} numberOfLines={1}>
            {gym?.name ?? ' '}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {wide && addMember}
          <IconButton
            icon="notifications-outline"
            badge={counts.expiring > 0 || subUrgent}
            onPress={() => router.push('/(admin-pages)/notifications' as any)}
            accessibilityLabel="Notifications"
          />
          <IconButton
            icon="settings-outline"
            onPress={() => router.push('/(admin-pages)/customization' as any)}
            accessibilityLabel="Gym settings"
          />
        </View>
      </View>

      {/* App-subscription warning, only when it matters */}
      {subUrgent && (
        <Card
          onPress={() => router.push('/(admin-pages)/subscription' as any)}
          style={[styles.subBanner, { backgroundColor: theme.warningSurface }]}
        >
          <Ionicons name="alert-circle" size={18} color={theme.warning} />
          <Text style={{ color: theme.text, fontSize: 12, fontWeight: '600', flex: 1 }}>
            {subDays! <= 0
              ? 'Your GymSync subscription has expired'
              : `GymSync subscription ends in ${subDays} day${subDays === 1 ? '' : 's'}`}
          </Text>
          <Text style={{ color: theme.warning, fontSize: 12, fontWeight: '800' }}>Renew</Text>
        </Card>
      )}

      <Columns>
        <View style={styles.grid}>
          <StatTile
            icon="people-outline"
            value={members.length}
            label="Total members"
            onPress={() => router.push('/(admin)/members' as any)}
          />
          <StatTile
            icon="checkmark-outline"
            value={counts.checkedInToday}
            label="Checked in today"
            onPress={() => router.push('/(admin)/attendance' as any)}
          />
        </View>
        <View style={styles.grid}>
          <StatTile
            icon="card-outline"
            value={counts.noPlan}
            label="No active plan"
            onPress={() => router.push({ pathname: '/(admin)/members', params: { filter: 'unpaid', t: String(Date.now()) } } as any)}
          />
          <StatTile
            icon="time-outline"
            value={counts.expiring}
            label="Expiring this week"
            valueColor={counts.expiring > 0 ? theme.warning : undefined}
            onPress={() => router.push({ pathname: '/(admin)/members', params: { filter: 'expiring', t: String(Date.now()) } } as any)}
          />
        </View>
      </Columns>

      <View style={{ marginTop: 12 }}>
        <Columns>
          {/* Red list */}
          <Card style={{ paddingVertical: 8 }}>
            <View style={styles.redHeader}>
              <View style={styles.redTitleRow}>
                <View style={[styles.dot, { backgroundColor: theme.warning }]} />
                <Text style={[styles.redTitle, { color: theme.text }]}>Red list</Text>
              </View>
              <Text style={{ color: theme.secondaryText, fontSize: 11, fontWeight: '600' }}>
                Needs attention
              </Text>
            </View>

            {redList.map((row, i) => (
              <Pressable
                key={row.key}
                onPress={() => router.push({ pathname: '/(admin)/members', params: { filter: row.key, t: String(Date.now()) } } as any)}
                style={({ pressed }) => [
                  styles.redRow,
                  i < redList.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <IconWell
                  name={row.icon}
                  color={row.hot && row.count > 0 ? theme.warning : theme.secondaryText}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.redRowTitle, { color: theme.text }]}>{row.title}</Text>
                  <Text style={[styles.redRowSub, { color: theme.secondaryText }]} numberOfLines={1}>
                    {row.sub}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.redCount,
                    { color: row.hot && row.count > 0 ? theme.warning : theme.text },
                  ]}
                >
                  {row.count}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={theme.secondaryText} />
              </Pressable>
            ))}
          </Card>

          {/* Shortcuts */}
          <View style={styles.grid}>
            <ActionTile
              icon="pricetags-outline"
              label="Plans"
              onPress={() => router.push('/(admin-pages)/plans' as any)}
            />
            <ActionTile
              icon="refresh-outline"
              label="Renewals"
              onPress={() => router.push('/(admin-pages)/renewals' as any)}
            />
            <ActionTile
              icon="calendar-outline"
              label="Calendar"
              onPress={() => router.push('/(admin-pages)/calendar' as any)}
            />
          </View>
        </Columns>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, gap: 12 },
  eyebrow: { fontSize: 12, fontWeight: '700' },
  gymName: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: 8 },
  subBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 12, marginBottom: 12,
  },
  grid: { flexDirection: 'row', gap: 12 },
  redHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 8,
  },
  redTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 7, height: 7, borderRadius: Radius.pill },
  redTitle: { fontSize: 14, fontWeight: '800' },
  redRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  redRowTitle: { fontSize: 13, fontWeight: '700' },
  redRowSub: { fontSize: 11, marginTop: 2 },
  redCount: { fontSize: 16, fontWeight: '800', marginRight: 2 },
});
