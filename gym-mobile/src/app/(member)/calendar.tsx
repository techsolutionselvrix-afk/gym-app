import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, GymHoliday, PublicHoliday, fetchPublicHolidaysIN } from '@/lib/api';
import MonthCalendar, { MarkedDate } from '@/components/MonthCalendar';
import {
  EmptyState,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  TopBar,
  Type,
} from '@/components/ui/kit';

const pad = (n: number) => String(n).padStart(2, '0');
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const prettyDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export default function MemberCalendarScreen() {
  const { theme } = useAppTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [gymHolidays, setGymHolidays] = useState<GymHoliday[]>([]);
  const [publicHolidays, setPublicHolidays] = useState<PublicHoliday[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [hol, pub] = await Promise.all([
      Api.listHolidays(year).catch(() => [] as GymHoliday[]),
      fetchPublicHolidaysIN(year),
    ]);
    setGymHolidays(hol ?? []);
    setPublicHolidays(pub);
  }, [year]);

  useEffect(() => { load(); }, [load]);

  const marks: MarkedDate[] = useMemo(() => [
    ...gymHolidays.map((h) => ({ date: h.date, dot: 'gym' as const })),
    ...publicHolidays.map((p) => ({ date: p.date, dot: 'public' as const })),
  ], [gymHolidays, publicHolidays]);

  const day = useMemo(() => ({
    gym: selected ? gymHolidays.filter((h) => h.date === selected) : [],
    pub: selected ? publicHolidays.filter((p) => p.date === selected) : [],
  }), [selected, gymHolidays, publicHolidays]);

  const upcoming = useMemo(
    () => gymHolidays.filter((h) => h.date >= todayIso()).sort((a, b) => a.date.localeCompare(b.date)),
    [gymHolidays],
  );

  const shift = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  return (
    <Screen>
      <TopBar title="Gym calendar" backTo="/(member)/dashboard" />

      <MonthCalendar
        year={year}
        month={month}
        marks={marks}
        selected={selected}
        onSelect={(iso) => setSelected(iso === selected ? null : iso)}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
      />

      {selected ? (
        <>
          <SectionHeader title={prettyDate(selected)} />
          {day.gym.length === 0 && day.pub.length === 0 ? (
            <Text style={[Type.caption, { color: theme.secondaryText, marginBottom: 18 }]}>
              The gym is open as usual.
            </Text>
          ) : (
            <ListGroup style={{ marginBottom: 18 }}>
              {day.gym.map((h) => (
                <ListRow key={h.id} icon="close-circle-outline" iconTone="danger" title={`Closed · ${h.title}`}
                  subtitle={h.description || undefined} />
              ))}
              {day.pub.map((p, i) => (
                <ListRow key={`p${i}`} icon="flag-outline" iconTone="info" title={p.localName}
                  subtitle={`Public holiday · ${p.name}`} />
              ))}
            </ListGroup>
          )}
        </>
      ) : null}

      <SectionHeader title="Upcoming closures" />
      {upcoming.length === 0 ? (
        <EmptyState icon="checkmark-circle-outline" title="No closures planned"
          body="If your gym closes for a holiday or maintenance, it’ll show up here." />
      ) : (
        <ListGroup>
          {upcoming.slice(0, 12).map((h) => (
            <ListRow key={h.id} icon="close-circle-outline" iconTone="danger" title={h.title}
              subtitle={`${prettyDate(h.date)}${h.description ? ` · ${h.description}` : ''}`}
              onPress={() => {
                const [y, m] = h.date.split('-').map(Number);
                setYear(y); setMonth(m); setSelected(h.date);
              }} />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
