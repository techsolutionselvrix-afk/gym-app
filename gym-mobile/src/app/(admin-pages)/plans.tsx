import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Plan } from '@/lib/api';
import {
  Banner,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  FieldLabel,
  IconButton,
  Loading,
  Screen,
  Segmented,
  Sheet,
  StatusPill,
  TextField,
  TopBar,
  Type,
} from '@/components/ui/kit';

type DurationKey = 30 | 90 | 180 | 365 | 'custom';

const DURATIONS: { key: DurationKey; label: string }[] = [
  { key: 30, label: 'Monthly' },
  { key: 90, label: 'Quarterly' },
  { key: 180, label: 'Half-yearly' },
  { key: 365, label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
];

const durationLabel = (days: number) => {
  if (days === 30) return '1 month';
  if (days === 90) return '3 months';
  if (days === 180) return '6 months';
  if (days === 365) return '12 months';
  if (days % 30 === 0) return `${days / 30} months`;
  return `${days} days`;
};

const price = (p: Plan) => {
  const sym = p.currency === 'INR' ? '₹' : `${p.currency ?? ''} `;
  return `${sym}${(p.price_cents / 100).toLocaleString('en-IN')}`;
};

export default function OwnerPlansScreen() {
  const { theme } = useAppTheme();
  const [gymId, setGymId] = useState<string | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'paused'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState<DurationKey>(30);
  const [months, setMonths] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const me = await Api.me().catch(() => null);
    setGymId(me?.gym_id ?? null);
    if (me?.gym_id) {
      // Include paused plans, otherwise a paused plan vanishes and can't be reactivated.
      const rows = await Api.listPlans(me.gym_id, { includePaused: true }).catch(() => [] as Plan[]);
      setPlans(rows ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const { active, paused } = useMemo(() => ({
    active: plans.filter((p) => p.active),
    paused: plans.filter((p) => !p.active),
  }), [plans]);

  const clearErr = (k: string) => setErrors((p) => (p[k] ? { ...p, [k]: '' } : p));

  const addPlan = async () => {
    if (!gymId) return;
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Give the plan a name.';
    const value = Number(amount);
    if (!amount.trim() || !isFinite(value) || value <= 0) next.amount = 'Enter a price above 0.';
    let days = typeof duration === 'number' ? duration : 0;
    if (duration === 'custom') {
      const m = Number(months);
      if (!Number.isInteger(m) || m < 1 || m > 120) next.months = 'Enter 1 to 120 months.';
      else days = m * 30;
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await Api.createPlan({
        gym_id: gymId,
        name: name.trim(),
        price_cents: Math.round(value * 100),
        duration_days: days,
        currency: 'INR',
        active: true,
      } as Partial<Plan>);
      setPlans((prev) => [...prev, created]);
      setName(''); setAmount(''); setDuration(30); setMonths(''); setErrors({});
      setOpen(false);
      setTab('active');
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (p: Plan) => {
    setBusyId(p.id);
    setError(null);
    try {
      const updated = await Api.updatePlan(p.id, { active: !p.active } as Partial<Plan>);
      setPlans((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const list = tab === 'active' ? active : paused;

  return (
    <Screen>
      <TopBar
        title="Membership plans"
        backTo="/(admin)/more"
        right={<IconButton icon="add" accent onPress={() => setOpen(true)} accessibilityLabel="New plan" />}
      />

      <Text style={[Type.caption, { color: theme.secondaryText, marginBottom: 14 }]}>
        Members only see active plans. Use any name for festive offers — e.g. “Diwali special”.
      </Text>

      {error ? <Banner tone="danger" icon="alert-circle" title={error} onPress={() => setError(null)} /> : null}

      <Segmented
        options={[
          { key: 'active', label: 'Active', count: active.length },
          { key: 'paused', label: 'Paused', count: paused.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState
          icon="pricetags-outline"
          title={tab === 'active' ? 'No active plans' : 'No paused plans'}
          body={tab === 'active' ? 'Create a plan so members can subscribe.' : 'Plans you pause show up here.'}
          action={tab === 'active' ? <Button label="New plan" icon="add" onPress={() => setOpen(true)} /> : undefined}
        />
      ) : (
        list.map((p) => (
          <Card key={p.id} style={styles.plan}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[Type.headline, { color: theme.text }]} numberOfLines={1}>{p.name}</Text>
              <Text style={[Type.caption, { color: theme.secondaryText, marginTop: 3 }]}>
                {durationLabel(p.duration_days)}
              </Text>
              <Text style={[Type.title2, { color: p.active ? theme.primary : theme.text, marginTop: 10 }]}>
                {price(p)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 10 }}>
              <StatusPill label={p.active ? 'Active' : 'Paused'} tone={p.active ? 'accent' : 'neutral'} />
              <Button
                label={p.active ? 'Pause' : 'Activate'}
                size="sm"
                variant={p.active ? 'secondary' : 'primary'}
                loading={busyId === p.id}
                onPress={() => toggle(p)}
              />
            </View>
          </Card>
        ))
      )}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="New plan"
        subtitle="Members can subscribe as soon as it’s active."
        footer={<Button label="Create plan" icon="checkmark" onPress={addPlan} loading={saving} />}
      >
        <TextField label="Plan name" icon="pricetag-outline" value={name}
          onChangeText={(t) => { setName(t); clearErr('name'); }} placeholder="e.g. Monthly or Diwali special"
          error={errors.name} />
        <TextField label="Price (₹)" icon="cash-outline" value={amount} keyboardType="decimal-pad"
          onChangeText={(t) => { setAmount(t.replace(/[^0-9.]/g, '')); clearErr('amount'); }} placeholder="999"
          error={errors.amount} />
        <FieldLabel>Duration</FieldLabel>
        <ChoiceChips options={DURATIONS} value={duration} onChange={(d) => { setDuration(d); clearErr('months'); }} />
        {duration === 'custom' ? (
          <TextField label="Number of months" icon="calendar-outline" value={months} keyboardType="number-pad"
            onChangeText={(t) => { setMonths(t.replace(/\D/g, '')); clearErr('months'); }} placeholder="e.g. 2"
            hint="Each month counts as 30 days." error={errors.months} />
        ) : null}
        {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
});
