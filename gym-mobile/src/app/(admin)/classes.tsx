import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Api, ApiError, GymClass, Profile } from '@/lib/api';
import MonthCalendar from '@/components/MonthCalendar';
import TimeField, { formatTimeLabel } from '@/components/TimeField';
import { showConfirm } from '@/components/ConfirmDialog';
import {
  Banner,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  FieldLabel,
  IconButton,
  Loading,
  PageHeader,
  Screen,
  Segmented,
  Sheet,
  TextField,
  Type,
} from '@/components/ui/kit';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const toIso = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date(y, m - 1, d, hh, mm);
  return isNaN(dt.getTime()) ? null : dt.toISOString();
};

const hhmm = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

export default function ClassesScreen() {
  const { theme } = useAppTheme();
  const [items, setItems] = useState<GymClass[]>([]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [capacity, setCapacity] = useState('20');
  const [trainerId, setTrainerId] = useState<string>('none');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const now0 = new Date();
  const [calYear, setCalYear] = useState(now0.getFullYear());
  const [calMonth, setCalMonth] = useState(now0.getMonth() + 1);

  const load = useCallback(async () => {
    const [rows, me, members] = await Promise.all([
      Api.listClasses().catch(() => [] as GymClass[]),
      Api.me().catch(() => null),
      Api.listMembers().catch(() => [] as Profile[]),
    ]);
    setItems(rows ?? []);
    // A trainer is the owner or any member they designate for the session.
    setPeople(me ? [me, ...(members ?? [])] : members ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const up = items.filter((c) => new Date(c.end_time).getTime() >= now)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
    const pa = items.filter((c) => new Date(c.end_time).getTime() < now)
      .sort((a, b) => b.start_time.localeCompare(a.start_time));
    return { upcoming: up, past: pa };
  }, [items]);

  const clearErr = (k: string) => setErrors((p) => (p[k] ? { ...p, [k]: '' } : p));

  const resetForm = () => {
    setName(''); setDate(''); setStartTime(''); setEndTime('');
    setCapacity('20'); setTrainerId('none'); setErrors({});
  };

  const addClass = async () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Enter a class name.';
    if (!date) next.date = 'Pick a date.';
    if (!startTime) next.startTime = 'Pick a start time.';
    if (!endTime) next.endTime = 'Pick an end time.';
    const cap = Number(capacity);
    if (!Number.isInteger(cap) || cap < 1) next.capacity = 'Enter a whole number of 1 or more.';
    const startIso = date && startTime ? toIso(date, startTime) : null;
    const endIso = date && endTime ? toIso(date, endTime) : null;
    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) next.endTime = 'Must be after the start time.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await Api.createClass({
        name: name.trim(),
        start_time: startIso!,
        end_time: endIso!,
        capacity: cap,
        trainer_id: trainerId === 'none' ? undefined : trainerId,
      });
      const trainer = people.find((p) => p.id === created.trainer_id);
      setItems((prev) => [...prev, { ...created, trainer_name: trainer?.full_name || trainer?.email || null }]);
      resetForm();
      setOpen(false);
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const remove = (c: GymClass) => {
    showConfirm({
      title: 'Delete this class?',
      message: `${c.name} will be removed from the schedule.`,
      confirmText: 'Delete',
      destructive: true,
      onConfirm: async () => {
        try {
          await Api.deleteClass(c.id);
          setItems((prev) => prev.filter((x) => x.id !== c.id));
        } catch (e) {
          setError(e instanceof ApiError ? e.message : (e as Error).message);
        }
      },
    });
  };

  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader
        title="Classes"
        subtitle={`${upcoming.length} upcoming`}
        right={<IconButton icon="add" accent onPress={() => setOpen(true)} accessibilityLabel="New class" />}
      />

      {error ? <Banner tone="danger" icon="alert-circle" title={error} onPress={() => setError(null)} /> : null}

      <Segmented
        options={[
          { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { key: 'past', label: 'Past', count: past.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState
          icon="barbell-outline"
          title={tab === 'upcoming' ? 'Nothing scheduled' : 'No past classes'}
          body={tab === 'upcoming' ? 'Schedule a class and it’ll show up here.' : undefined}
          action={tab === 'upcoming' ? <Button label="New class" icon="add" onPress={() => setOpen(true)} /> : undefined}
        />
      ) : (
        list.map((c) => {
          const start = new Date(c.start_time);
          const mins = Math.round((new Date(c.end_time).getTime() - start.getTime()) / 60000);
          return (
            <Card key={c.id} style={[styles.classCard, tab === 'past' && { opacity: 0.6 }]}>
              <View style={[styles.dateBlock, { backgroundColor: tab === 'upcoming' ? theme.primarySoft : theme.elevated }]}>
                <Text style={[Type.title2, { color: tab === 'upcoming' ? theme.primary : theme.text }]}>
                  {start.getDate()}
                </Text>
                <Text style={[Type.micro, { color: tab === 'upcoming' ? theme.primary : theme.secondaryText }]}>
                  {MONTHS[start.getMonth()]}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[Type.headline, { color: theme.text }]} numberOfLines={1}>{c.name}</Text>
                <View style={styles.meta}>
                  <Ionicons name="time-outline" size={13} color={theme.secondaryText} />
                  <Text style={[Type.caption, { color: theme.secondaryText }]}>
                    {formatTimeLabel(hhmm(c.start_time))} – {formatTimeLabel(hhmm(c.end_time))} · {mins} min
                  </Text>
                </View>
                <View style={styles.meta}>
                  <Ionicons name="person-outline" size={13} color={theme.secondaryText} />
                  <Text style={[Type.caption, { color: theme.secondaryText }]} numberOfLines={1}>
                    {c.trainer_name ?? 'No trainer'} · {c.capacity} spots
                  </Text>
                </View>
              </View>
              <IconButton icon="trash-outline" onPress={() => remove(c)} accessibilityLabel={`Delete ${c.name}`} />
            </Card>
          );
        })
      )}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="New class"
        footer={<Button label="Schedule class" icon="checkmark" onPress={addClass} loading={saving} />}
      >
        <TextField label="Class name" icon="barbell-outline" value={name}
          onChangeText={(t) => { setName(t); clearErr('name'); }} placeholder="e.g. Morning HIIT"
          error={errors.name} />

        <FieldLabel>Date</FieldLabel>
        <View style={[styles.calWrap, { backgroundColor: theme.elevated, borderColor: errors.date ? theme.danger : 'transparent' }]}>
          <MonthCalendar
            bare
            showLegend={false}
            year={calYear}
            month={calMonth}
            marks={[]}
            selected={date || null}
            onSelect={(iso) => { setDate(iso); clearErr('date'); }}
            onPrev={() => { const d = new Date(calYear, calMonth - 2, 1); setCalYear(d.getFullYear()); setCalMonth(d.getMonth() + 1); }}
            onNext={() => { const d = new Date(calYear, calMonth, 1); setCalYear(d.getFullYear()); setCalMonth(d.getMonth() + 1); }}
          />
        </View>
        {errors.date ? <Text style={[Type.caption, { color: theme.danger, marginTop: -8, marginBottom: 12 }]}>{errors.date}</Text> : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <TimeField label="Starts" value={startTime} error={errors.startTime}
              onChange={(v) => { setStartTime(v); clearErr('startTime'); }} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Ends" value={endTime} error={errors.endTime}
              onChange={(v) => { setEndTime(v); clearErr('endTime'); }} />
          </View>
        </View>

        <FieldLabel>Trainer</FieldLabel>
        <ChoiceChips
          options={[
            { key: 'none', label: 'Unassigned' },
            ...people.map((p) => ({
              key: p.id,
              label: `${p.full_name || p.email || 'Member'}${p.role === 'admin' ? ' (you)' : ''}`,
            })),
          ]}
          value={trainerId}
          onChange={setTrainerId}
        />

        <TextField label="Capacity" icon="people-outline" value={capacity} keyboardType="number-pad"
          onChangeText={(t) => { setCapacity(t.replace(/\D/g, '')); clearErr('capacity'); }}
          placeholder="20" error={errors.capacity} />

        {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  classCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10 },
  dateBlock: { width: 54, height: 58, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  calWrap: { borderRadius: Radius.lg, padding: 10, borderWidth: 1.5, marginBottom: 14 },
});
