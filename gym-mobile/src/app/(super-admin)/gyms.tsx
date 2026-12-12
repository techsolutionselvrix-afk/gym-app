import { useCallback, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, Gym } from '@/lib/api';
import { mapsUrl } from '@/lib/location';
import { showConfirm } from '@/components/ConfirmDialog';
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
  type Tone,
} from '@/components/ui/kit';

type Filter = 'all' | 'active' | 'trial' | 'suspended';
const DAY = 86400000;

const statusTone = (s: Gym['status']): Tone => (s === 'active' ? 'accent' : s === 'trial' ? 'warning' : 'danger');
const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function SuperAdminGymsScreen() {
  const { theme } = useAppTheme();
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<Gym | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: Tone; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const rows = await Api.listGyms().catch(() => [] as Gym[]);
    setGyms(rows ?? []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const counts = useMemo(() => ({
    all: gyms.length,
    active: gyms.filter((g) => g.status === 'active').length,
    trial: gyms.filter((g) => g.status === 'trial').length,
    suspended: gyms.filter((g) => g.status === 'suspended').length,
  }), [gyms]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gyms.filter((g) =>
      (filter === 'all' || g.status === filter) &&
      (!q || g.name.toLowerCase().includes(q) || (g.email ?? '').toLowerCase().includes(q)));
  }, [gyms, search, filter]);

  const subLeft = (g: Gym) =>
    g.subscription_ends_at ? Math.ceil((new Date(g.subscription_ends_at).getTime() - Date.now()) / DAY) : null;

  const setStatus = (g: Gym, status: Gym['status']) => {
    const verb = status === 'suspended' ? 'Suspend' : status === 'active' ? (g.status === 'trial' ? 'Activate' : 'Reactivate') : 'Update';
    showConfirm({
      title: `${verb} ${g.name}?`,
      message: status === 'suspended'
        ? 'The owner and members lose access until you reactivate it.'
        : 'The gym gets full access again.',
      confirmText: verb,
      destructive: status === 'suspended',
      onConfirm: async () => {
        setBusy(true);
        try {
          const updated = await Api.updateGym(g.id, { status } as Partial<Gym>);
          setGyms((prev) => prev.map((x) => (x.id === g.id ? updated : x)));
          setSelected(updated);
          setNotice({ tone: 'accent', text: `${g.name} is now ${status}.` });
        } catch (e) {
          setNotice({ tone: 'danger', text: e instanceof ApiError ? e.message : (e as Error).message });
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const addGym = async () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Enter the gym’s name.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await Api.createGym({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      });
      setGyms((prev) => [created, ...prev]);
      setName(''); setEmail(''); setPhone(''); setAddress(''); setErrors({});
      setAddOpen(false);
      setNotice({ tone: 'accent', text: `${created.name} created. Share its join code with the owner.` });
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const sel = selected;
  const selLeft = sel ? subLeft(sel) : null;

  return (
    <Screen refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <PageHeader
        title="Gyms"
        subtitle={`${gyms.length} on GymSync`}
        right={<IconButton icon="add" accent onPress={() => setAddOpen(true)} accessibilityLabel="Add gym" />}
      />

      {notice ? <Banner tone={notice.tone} title={notice.text} onPress={() => setNotice(null)} /> : null}

      <SearchField value={search} onChangeText={setSearch} placeholder="Search gym or email" />
      <FilterChips
        options={[
          { key: 'all', label: `All · ${counts.all}` },
          { key: 'active', label: `Active · ${counts.active}` },
          { key: 'trial', label: `Trial · ${counts.trial}` },
          { key: 'suspended', label: `Suspended · ${counts.suspended}` },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState icon="business-outline" title={search ? 'No matches' : 'No gyms here'}
          body={search ? 'Try a different name or email.' : undefined} />
      ) : (
        <ListGroup>
          {list.map((g) => {
            const left = subLeft(g);
            return (
              <ListRow
                key={g.id}
                leading={<Avatar name={g.name} />}
                title={g.name}
                subtitle={
                  left == null ? (g.email || 'No contact email')
                  : left <= 0 ? 'Subscription expired'
                  : `Subscription: ${left} day${left === 1 ? '' : 's'} left`
                }
                right={<StatusPill label={g.status} tone={statusTone(g.status)} />}
                onPress={() => setSelected(g)}
              />
            );
          })}
        </ListGroup>
      )}

      <Sheet
        visible={!!sel}
        onClose={() => setSelected(null)}
        title={sel?.name ?? ''}
        subtitle={sel ? `Status: ${sel.status}` : undefined}
        footer={sel ? (
          <View style={{ gap: 10 }}>
            {sel.status === 'trial' ? (
              <Button label="Activate gym" icon="checkmark-circle-outline" loading={busy}
                onPress={() => setStatus(sel, 'active')} />
            ) : null}
            {sel.status === 'suspended' ? (
              <Button label="Reactivate gym" icon="refresh-outline" loading={busy}
                onPress={() => setStatus(sel, 'active')} />
            ) : (
              <Button label="Suspend gym" icon="ban-outline" variant="danger" loading={busy}
                onPress={() => setStatus(sel, 'suspended')} />
            )}
          </View>
        ) : undefined}
      >
        {sel ? (
          <ListGroup style={{ backgroundColor: theme.elevated, marginBottom: 8 }}>
            <ListRow icon="mail-outline" title="Contact email" subtitle={sel.email || 'Not added'} />
            <ListRow icon="call-outline" title="Phone" subtitle={sel.phone || 'Not added'} />
            <ListRow
              icon="location-outline"
              title="Location"
              subtitle={sel.address || (sel.latitude != null ? 'Pin set — tap to open map' : 'Not set')}
              onPress={sel.latitude != null && sel.longitude != null
                ? () => Linking.openURL(mapsUrl(sel.latitude!, sel.longitude!)).catch(() => {})
                : undefined}
            />
            <ListRow icon="key-outline" title="Join code" subtitle={sel.join_code || '—'} />
            <ListRow
              icon="card-outline"
              iconTone={selLeft != null && selLeft <= 7 ? 'warning' : 'accent'}
              title="GymSync subscription"
              subtitle={selLeft == null ? 'Not set' : selLeft <= 0 ? `Expired ${fmtDate(sel.subscription_ends_at)}` : `Ends ${fmtDate(sel.subscription_ends_at)} · ${selLeft}d left`}
            />
          </ListGroup>
        ) : null}
      </Sheet>

      <Sheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a gym"
        subtitle="Usually owners create their own gym when they sign up. Use this to set one up for them."
        footer={<Button label="Create gym" icon="checkmark" onPress={addGym} loading={saving} />}
      >
        <TextField label="Gym name" icon="business-outline" value={name} autoCapitalize="words"
          onChangeText={(t) => { setName(t); setErrors((e) => ({ ...e, name: '' })); }} error={errors.name} />
        <TextField label="Contact email · optional" icon="mail-outline" value={email} autoCapitalize="none"
          keyboardType="email-address" onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: '' })); }}
          error={errors.email} />
        <TextField label="Phone · optional" icon="call-outline" value={phone} keyboardType="phone-pad" onChangeText={setPhone} />
        <TextField label="Address · optional" icon="location-outline" value={address} onChangeText={setAddress} />
        {errors.form ? <Banner tone="danger" icon="alert-circle" title={errors.form} /> : null}
      </Sheet>
    </Screen>
  );
}
