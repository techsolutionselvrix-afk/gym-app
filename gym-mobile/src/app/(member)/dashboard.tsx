import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Modal,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, Attendance, GymHoliday, MembershipRow, Profile } from '@/lib/api';
import { ActionTile, Card, Chip, Columns, Screen, IconButton, StatTile } from '@/components/ui/kit';

const DAY = 86400000;
// A personal target, not data: the bar chart measures progress against it.
const WEEKLY_GOAL = 5;
const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const firstName = (full?: string | null, email?: string | null) => {
  const n = (full ?? '').trim();
  if (n) return n.split(/\s+/)[0];
  if (email) return email.split('@')[0];
  return 'there';
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function MemberDashboard() {
  const { theme } = useAppTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [history, setHistory] = useState<Attendance[]>([]);
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [holidays, setHolidays] = useState<GymHoliday[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        Api.me().catch(() => null),
        Api.myAttendance(200).catch(() => [] as Attendance[]),
        Api.myMemberships().catch(() => [] as MembershipRow[]),
        Api.listHolidays().catch(() => [] as GymHoliday[]),
      ]).then(([p, a, m, h]) => {
        if (!active) return;
        if (p) setProfile(p);
        setHistory(a ?? []);
        setMemberships(m ?? []);
        setHolidays(h ?? []);
      });
      return () => { active = false; };
    }, []),
  );

  const name = firstName(profile?.full_name, profile?.email);

  const stats = useMemo(() => {
    const days = new Set(history.map((h) => dayKey(new Date(h.checked_in_at))));

    // Streak: consecutive days ending today — or yesterday, so the streak
    // doesn't read 0 every morning before the member has checked in.
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(dayKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const now = new Date();
    const monthVisits = new Set(
      history
        .filter((h) => {
          const d = new Date(h.checked_in_at);
          return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
        })
        .map((h) => dayKey(new Date(h.checked_in_at))),
    ).size;

    // Monday-start week.
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        done: days.has(dayKey(d)),
        future: d.getTime() > today.getTime(),
        isToday: d.getTime() === today.getTime(),
      };
    });

    return {
      streak,
      monthVisits,
      allTime: days.size,
      week,
      weekDone: week.filter((w) => w.done).length,
    };
  }, [history]);

  const plan = useMemo(() => {
    const now = Date.now();
    const active = memberships
      .filter((m) => m.status === 'active' && new Date(m.end_date).getTime() >= now)
      .sort((a, b) => new Date(b.end_date).getTime() - new Date(a.end_date).getTime())[0];
    if (!active) return null;
    return {
      name: active.plan_name,
      daysLeft: Math.max(0, Math.ceil((new Date(active.end_date).getTime() - now) / DAY)),
    };
  }, [memberships]);

  const upcomingHolidays = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return holidays.filter((h) => h.date >= today).slice(0, 5);
  }, [holidays]);

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push('/(member)/profile' as any)}
          style={[styles.avatar, { borderColor: theme.primary, backgroundColor: theme.card }]}
        >
          <Text style={[styles.avatarText, { color: theme.primary }]}>
            {name.charAt(0).toUpperCase()}
          </Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.welcome, { color: theme.secondaryText }]}>Welcome back</Text>
          <Text style={[styles.hello, { color: theme.text }]} numberOfLines={1}>
            Hello, {name}
          </Text>
        </View>
        <IconButton
          icon="notifications-outline"
          badge={upcomingHolidays.length > 0}
          onPress={() => setNotifOpen(true)}
          accessibilityLabel="Notifications"
        />
      </View>

      <Columns>
        {/* Streak hero */}
        <Card style={styles.hero}>
          {/* Decorative glow behind the flame orb */}
          <View style={[styles.glow, { backgroundColor: theme.primary }]} />
          <View style={[styles.orb, { backgroundColor: theme.primarySoft, borderColor: theme.primarySoft }]}>
            <Ionicons name="flame" size={34} color={theme.primary} />
          </View>

          <View style={styles.heroLabelRow}>
            <Ionicons name="flame-outline" size={14} color={theme.primary} />
            <Text style={[styles.heroLabel, { color: theme.text }]}>Current streak</Text>
          </View>
          <View style={styles.heroValueRow}>
            <Text style={[styles.heroValue, { color: theme.text }]}>{stats.streak}</Text>
            <Text style={[styles.heroUnit, { color: theme.secondaryText }]}>
              {stats.streak === 1 ? 'day' : 'days'}
            </Text>
          </View>
          <View style={styles.chipRow}>
            <Chip
              icon="checkmark"
              label={`${stats.monthVisits} check-in${stats.monthVisits === 1 ? '' : 's'}`}
            />
            {plan ? (
              <Chip accent label={`${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left on plan`} />
            ) : (
              <Pressable onPress={() => router.push('/(member)/membership' as any)}>
                <Chip label="No active plan · Subscribe" icon="alert-circle-outline" />
              </Pressable>
            )}
          </View>
        </Card>

        {/* Weekly goal */}
        <Card style={{ flexGrow: 1 }}>
          <View style={styles.goalHeader}>
            <View style={styles.goalTitleRow}>
              <Ionicons name="locate-outline" size={15} color={theme.secondaryText} />
              <Text style={[styles.goalTitle, { color: theme.text }]}>Weekly goal</Text>
            </View>
            <Text style={{ color: theme.secondaryText, fontSize: 12, fontWeight: '700' }}>
              <Text style={{ color: theme.primary }}>{stats.weekDone}</Text> / {WEEKLY_GOAL} days
            </Text>
          </View>
          <View style={styles.bars}>
            {stats.week.map((w, i) => (
              <View key={i} style={styles.barCol}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: w.done ? 30 : w.future ? 12 : 18,
                      backgroundColor: w.done
                        ? theme.primary
                        : w.future
                        ? theme.elevated
                        : theme.border,
                    },
                  ]}
                />
                <Text
                  style={{
                    color: w.isToday ? theme.text : theme.secondaryText,
                    fontSize: 10,
                    fontWeight: w.isToday ? '800' : '500',
                    marginTop: 6,
                  }}
                >
                  {WEEK_LETTERS[i]}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      </Columns>
      <View style={{ marginTop: 12 }}>
        <Columns>
          {/* Stats */}
          <View style={styles.row}>
            <StatTile icon="pulse-outline" value={stats.allTime} label="Visits all time" />
            <StatTile icon="calendar-outline" value={stats.monthVisits} label="This month" />
          </View>

          {/* Shortcuts */}
          <View style={styles.row}>
            <ActionTile
              accent
              icon="qr-code-outline"
              label="QR check-in"
              onPress={() => router.push('/(member)/scan' as any)}
            />
            <ActionTile
              icon="calendar-clear-outline"
              label="Calendar"
              onPress={() => router.push('/(member)/calendar' as any)}
            />
            <ActionTile
              icon="nutrition-outline"
              label="Diet plan"
              onPress={() => router.push('/(member)/diet-plan' as any)}
            />
          </View>
        </Columns>
      </View>

      {/* Notifications */}
      <Modal visible={notifOpen} transparent animationType="fade" onRequestClose={() => setNotifOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.card }]}>
            <View style={styles.sheetHeader}>
              <Ionicons name="notifications-outline" size={20} color={theme.text} />
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Notifications</Text>
            </View>

            {upcomingHolidays.length === 0 ? (
              <Text style={{ color: theme.secondaryText, fontSize: 13, lineHeight: 19, marginBottom: 18 }}>
                You're all caught up. We'll let you know when there's something new.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 320, marginBottom: 14 }} showsVerticalScrollIndicator={false}>
                {upcomingHolidays.map((h) => (
                  <View key={h.id} style={[styles.notice, { backgroundColor: theme.elevated }]}>
                    <Text style={{ color: theme.danger, fontSize: 10, fontWeight: '800', marginBottom: 4 }}>
                      GYM CLOSED · {h.date}
                    </Text>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{h.title}</Text>
                    {h.description ? (
                      <Text style={{ color: theme.secondaryText, fontSize: 12, marginTop: 4 }}>
                        {h.description}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
            )}

            <View style={styles.row}>
              <ActionTile
                icon="calendar-clear-outline"
                label="Open calendar"
                onPress={() => { setNotifOpen(false); router.push('/(member)/calendar' as any); }}
              />
              <ActionTile accent icon="close" label="Close" onPress={() => setNotifOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  avatar: {
    width: 42, height: 42, borderRadius: Radius.pill, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800' },
  welcome: { fontSize: 12, fontWeight: '500' },
  hello: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, marginTop: 1 },

  hero: { overflow: 'hidden', paddingVertical: 20, minHeight: 168 },
  glow: {
    position: 'absolute', right: -70, top: -40, width: 220, height: 220,
    borderRadius: Radius.pill, opacity: 0.08,
  },
  orb: {
    position: 'absolute', right: 18, top: 34, width: 84, height: 84,
    borderRadius: Radius.pill, borderWidth: 10, alignItems: 'center', justifyContent: 'center',
  },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroLabel: { fontSize: 12, fontWeight: '700' },
  heroValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 6 },
  heroValue: { fontSize: 52, fontWeight: '900', letterSpacing: -2, lineHeight: 56 },
  heroUnit: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },

  goalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goalTitle: { fontSize: 13, fontWeight: '700' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 16, height: 52 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 6 },

  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },

  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 22,
  },
  sheet: {
    borderRadius: Radius.lg, padding: 20,
    maxWidth: 440, width: '100%', alignSelf: 'center',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sheetTitle: { fontSize: 17, fontWeight: '800' },
  notice: { padding: 12, borderRadius: Radius.md, marginBottom: 8 },
});
