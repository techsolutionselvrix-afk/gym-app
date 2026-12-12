import { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { IconButton, Type } from '@/components/ui/kit';

export type MarkedDate = {
  date: string; // YYYY-MM-DD
  dot: 'gym' | 'public';
  title?: string;
};

type Props = {
  year: number;
  month: number; // 1-12
  marks: MarkedDate[];
  selected?: string | null;
  onSelect?: (iso: string) => void;
  onPrev: () => void;
  onNext: () => void;
  /** Hide the legend when the calendar is used as a plain date picker. */
  showLegend?: boolean;
  /** Render without its own card surface (when already inside one). */
  bare?: boolean;
  /** Days to fill with the accent tint, e.g. days a member checked in. */
  highlight?: string[];
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export default function MonthCalendar({
  year, month, marks, selected, onSelect, onPrev, onNext, showLegend = true, bare = false, highlight,
}: Props) {
  const { theme } = useAppTheme();

  const grid = useMemo(() => {
    const first = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month]);

  const marksByDay = useMemo(() => {
    const m = new Map<string, MarkedDate[]>();
    for (const mk of marks) m.set(mk.date, [...(m.get(mk.date) ?? []), mk]);
    return m;
  }, [marks]);

  const now = new Date();
  const todayIso = isoOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const lit = useMemo(() => new Set(highlight ?? []), [highlight]);

  return (
    <View style={[styles.wrap, !bare && { backgroundColor: theme.card, padding: 14 }]}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" onPress={onPrev} accessibilityLabel="Previous month" />
        <Text style={[Type.headline, { color: theme.text }]}>
          {MONTHS[month - 1]} {year}
        </Text>
        <IconButton icon="chevron-forward" onPress={onNext} accessibilityLabel="Next month" />
      </View>

      <View style={styles.weekRow}>
        {WEEK.map((w, i) => (
          <Text key={i} style={[Type.micro, styles.weekCell, { color: theme.secondaryText }]}>{w}</Text>
        ))}
      </View>

      <View style={styles.grid}>
        {grid.map((d, i) => {
          if (d == null) return <View key={i} style={styles.cell} />;
          const iso = isoOf(year, month, d);
          const isToday = iso === todayIso;
          const isSel = selected === iso;
          const isLit = lit.has(iso);
          const dayMarks = marksByDay.get(iso) ?? [];
          const hasGym = dayMarks.some((x) => x.dot === 'gym');
          const hasPublic = dayMarks.some((x) => x.dot === 'public');
          return (
            <Pressable key={i} onPress={() => onSelect?.(iso)} style={styles.cell} accessibilityLabel={iso}>
              <View
                style={[
                  styles.dayCircle,
                  isLit && !isSel && { backgroundColor: theme.primarySoft },
                  isSel && { backgroundColor: theme.primary },
                  isToday && !isSel && { borderWidth: 1.5, borderColor: theme.primary },
                ]}
              >
                <Text
                  style={{
                    color: isSel ? theme.onPrimary : isLit ? theme.primary : theme.text,
                    fontWeight: isToday || isSel || isLit ? '800' : '600',
                    fontSize: 14,
                  }}
                >
                  {d}
                </Text>
              </View>
              <View style={styles.dotsRow}>
                {hasGym && <View style={[styles.dot, { backgroundColor: theme.danger }]} />}
                {hasPublic && <View style={[styles.dot, { backgroundColor: theme.info }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {showLegend && (
        <View style={styles.legend}>
          <Legend color={theme.danger} label="Gym closed" />
          <Legend color={theme.info} label="Public holiday" />
        </View>
      )}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[Type.caption, { color: theme.secondaryText }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: Radius.lg, marginBottom: 14 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12,
  },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 50, alignItems: 'center', justifyContent: 'center' },
  dayCircle: {
    width: 36, height: 36, borderRadius: Radius.pill,
    alignItems: 'center', justifyContent: 'center',
  },
  dotsRow: { flexDirection: 'row', gap: 3, height: 5, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  legend: { flexDirection: 'row', gap: 18, marginTop: 12, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
