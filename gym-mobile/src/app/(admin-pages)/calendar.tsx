import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, ApiError, GymHoliday, PublicHoliday, fetchPublicHolidaysIN } from '@/lib/api';
import MonthCalendar, { MarkedDate } from '@/components/MonthCalendar';
import { showConfirm } from '@/components/ConfirmDialog';
import {
  Banner,
  Button,
  EmptyState,
  FieldLabel,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  Sheet,
  TextField,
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

export default function AdminCalendarScreen() {
  const { theme } = useAppTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [gymHolidays, setGymHolidays] = useState<GymHoliday[]>([]);
  const [publicHolidays, setPublicHolidays] = useState<PublicHoliday[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [pickYear, setPickYear] = useState(now.getFullYear());
  const [pickMonth, setPickMonth] = useState(now.getMonth() + 1);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  const openAdd = () => {
    const seed = selected ?? todayIso();
    setNewDate(seed);
    const [y, m] = seed.split('-').map(Number);
    setPickYear(y); setPickMonth(m);
    setTitle(''); setNote(''); setErrors({});
    setOpen(true);
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (!newDate) next.date = 'Pick a date.';
    else if (newDate < todayIso()) next.date = 'Pick today or a future date.';
    if (title.trim().length < 2) next.title = 'Give it a short title.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await Api.createHoliday({
        date: newDate,
        title: title.trim(),
        description: note.trim() || undefined,
      });
      setGymHolidays((prev) => [...prev, created]);
      setSelected(created.date);
      setOpen(false);
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const remove = (h: GymHoliday) => {
    showConfirm({
      title: 'Remove this closure?',
      message: `${h.title} on ${prettyDate(h.date)} — members will no longer see it.`,
      confirmText: 'Remove',
      destructive: true,
      onConfirm: async () => {
        try {
          await Api.deleteHoliday(h.id);
          setGymHolidays((prev) => prev.filter((x) => x.id !== h.id));
        } catch (e) {
          setError(e instanceof ApiError ? e.message : (e as Error).message);
        }
      },
    });
  };

  return (
    <Screen>
      <TopBar
        title="Calendar"
        backTo="/(admin)/more"
        right={<IconButton icon="add" accent onPress={openAdd} accessibilityLabel="Add closure" />}
      />

      {error ? <Banner tone="danger" icon="alert-circle" title={error} onPress={() => setError(null)} /> : null}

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
          <SectionHeader
            title={prettyDate(selected)}
            right={selected >= todayIso() && day.gym.length === 0
              ? <Button label="Close gym" size="sm" icon="add" variant="secondary" onPress={openAdd} />
              : undefined}
          />
          {day.gym.length === 0 && day.pub.length === 0 ? (
            <Text style={[Type.caption, { color: theme.secondaryText, marginBottom: 18 }]}>
              Nothing on this day.
            </Text>
          ) : (
            <ListGroup style={{ marginBottom: 18 }}>
              {day.gym.map((h) => (
                <ListRow key={h.id} icon="close-circle-outline" iconTone="danger" title={h.title}
                  subtitle={h.description || 'Gym closed'}
                  right={<IconButton icon="trash-outline" onPress={() => remove(h)} accessibilityLabel="Remove" />} />
              ))}
              {day.pub.map((p, i) => (
                <ListRow key={`p${i}`} icon="flag-outline" iconTone="info" title={p.localName} subtitle={`Public holiday · ${p.name}`} />
              ))}
            </ListGroup>
          )}
        </>
      ) : null}

      <SectionHeader title="Upcoming closures" />
      {upcoming.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title="No closures planned"
          body="Close the gym for a holiday or maintenance and every member sees it on their calendar."
          action={<Button label="Add a closure" icon="add" variant="secondary" onPress={openAdd} />}
        />
      ) : (
        <ListGroup>
          {upcoming.slice(0, 12).map((h) => (
            <ListRow key={h.id} icon="close-circle-outline" iconTone="danger" title={h.title}
              subtitle={prettyDate(h.date)} onPress={() => {
                const [y, m] = h.date.split('-').map(Number);
                setYear(y); setMonth(m); setSelected(h.date);
              }} />
          ))}
        </ListGroup>
      )}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Close the gym"
        subtitle="Members will see this on their calendar and in notifications."
        footer={<Button label="Add closure" icon="checkmark" onPress={save} loading={saving} />}
      >
        <FieldLabel>Date</FieldLabel>
        <View style={[styles.calWrap, { backgroundColor: theme.elevated, borderColor: errors.date ? theme.danger : 'transparent' }]}>
          <MonthCalendar
            bare
            showLegend={false}
            year={pickYear}
            month={pickMonth}
            marks={marks}
            selected={newDate || null}
            onSelect={(iso) => { setNewDate(iso); setErrors((e) => ({ ...e, date: '' })); }}
            onPrev={() => { const d = new Date(pickYear, pickMonth - 2, 1); setPickYear(d.getFullYear()); setPickMonth(d.getMonth() + 1); }}
            onNext={() => { const d = new Date(pickYear, pickMonth, 1); setPickYear(d.getFullYear()); setPickMonth(d.getMonth() + 1); }}
          />
        </View>
        {errors.date ? <Text style={[Type.caption, { color: theme.danger, marginTop: -8, marginBottom: 12 }]}>{errors.date}</Text> : null}

        <TextField label="Reason" icon="information-circle-outline" value={title}
          onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: '' })); }}
          placeholder="e.g. Maintenance day" error={errors.title} />
        <TextField label="Note for members · optional" icon="chatbubble-outline" value={note}
          onChangeText={setNote} placeholder="e.g. Reopening Tuesday 6 AM" />
        {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  calWrap: { borderRadius: Radius.lg, padding: 10, borderWidth: 1.5, marginBottom: 14 },
});
