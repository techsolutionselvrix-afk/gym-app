import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, Attendance } from '@/lib/api';
import MonthCalendar from '@/components/MonthCalendar';
import {
  Card,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Row,
  Screen,
  SectionHeader,
  StatTile,
  Type,
} from '@/components/ui/kit';

const pad = (n: number) => String(n).padStart(2, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const fmtMins = (mins: number) => {
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m` : `${mins}m`;
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'];

export default function MemberAttendanceScreen() {
  const { theme } = useAppTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const r = await Api.myAttendance(200).catch(() => [] as Attendance[]);
    setRows(r ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const view = useMemo(() => {
    const inMonth = rows
      .map((r) => ({ r, d: new Date(r.checked_in_at) }))
      .filter(({ d }) => d.getFullYear() === year && d.getMonth() + 1 === month)
      .sort((a, b) => b.d.getTime() - a.d.getTime());

    const days = Array.from(new Set(inMonth.map(({ d }) => localIso(d))));

    // Rate counts only days that have already happened this month.
    const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;
    const isFuture = year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1);
    const elapsed = isFuture ? 0 : isCurrent ? now.getDate() : new Date(year, month, 0).getDate();
    const pct = elapsed ? Math.min(100, Math.round((days.length / elapsed) * 100)) : 0;

    const sessions = inMonth
      .filter(({ r }) => r.checked_out_at)
      .map(({ r }) => Math.round((new Date(r.checked_out_at!).getTime() - new Date(r.checked_in_at).getTime()) / 60000))
      .filter((m) => m > 0);
    const avg = sessions.length ? Math.round(sessions.reduce((a, b) => a + b, 0) / sessions.length) : null;

    return { inMonth, days, pct, elapsed, avg };
  }, [rows, year, month]);

  const shift = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader title="Attendance" subtitle="Every visit, in one place" />

      {loading ? (
        <Loading />
      ) : (
        <>
          <Card style={{ marginBottom: 12, padding: 20 }}>
            <Text style={[Type.micro, { color: theme.secondaryText }]}>{MONTHS[month - 1].toUpperCase()} {year}</Text>
            <View style={styles.rateRow}>
              <Text style={[Type.display, { color: theme.text }]}>{view.pct}</Text>
              <Text style={[Type.title3, { color: theme.secondaryText, marginBottom: 8 }]}>%</Text>
            </View>
            <Text style={[Type.caption, { color: theme.secondaryText }]}>
              {view.elapsed === 0
                ? 'This month hasn’t started yet.'
                : `${view.days.length} of ${view.elapsed} day${view.elapsed === 1 ? '' : 's'} so far`}
            </Text>
            <View style={[styles.track, { backgroundColor: theme.elevated }]}>
              <View style={[styles.fill, { width: `${Math.max(view.pct, 2)}%`, backgroundColor: theme.primary }]} />
            </View>
          </Card>

          <Row style={{ marginBottom: 12 }}>
            <StatTile icon="calendar-outline" value={view.days.length} label="Days this month" />
            <StatTile icon="stopwatch-outline" value={view.avg != null ? fmtMins(view.avg) : '—'} label="Avg session" />
          </Row>

          <MonthCalendar
            year={year}
            month={month}
            marks={[]}
            highlight={view.days}
            showLegend={false}
            onPrev={() => shift(-1)}
            onNext={() => shift(1)}
          />

          <SectionHeader title="Visits" />
          {view.inMonth.length === 0 ? (
            <EmptyState
              icon="footsteps-outline"
              title="No visits this month"
              body="Scan the gym’s QR code when you arrive and it shows up here."
            />
          ) : (
            <ListGroup>
              {view.inMonth.map(({ r, d }) => {
                const out = r.checked_out_at ? new Date(r.checked_out_at) : null;
                const mins = out ? Math.round((out.getTime() - d.getTime()) / 60000) : null;
                return (
                  <ListRow
                    key={r.id}
                    leading={
                      <View style={[styles.dateBlock, { backgroundColor: theme.primarySoft }]}>
                        <Text style={[Type.headline, { color: theme.primary }]}>{d.getDate()}</Text>
                      </View>
                    }
                    title={d.toLocaleDateString(undefined, { weekday: 'long' })}
                    subtitle={`In ${fmtTime(d)}${out ? ` · Out ${fmtTime(out)}` : ''} · ${r.method === 'manual' ? 'Front desk' : 'QR'}`}
                    right={
                      <Text style={[Type.callout, { color: out ? theme.text : theme.primary }]}>
                        {mins != null ? fmtMins(Math.max(0, mins)) : 'Open'}
                      </Text>
                    }
                  />
                );
              })}
            </ListGroup>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rateRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 6 },
  track: { height: 8, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  dateBlock: { width: 38, height: 38, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
});
