import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { Api, ApiError, PaymentRequest } from '@/lib/api';
import {
  Avatar,
  Banner,
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  PageHeader,
  Row,
  Screen,
  SearchField,
  Segmented,
  Sheet,
  StatTile,
  StatusPill,
  TextField,
  Type,
  type Tone,
} from '@/components/ui/kit';

type Tab = 'pending' | 'all';

const fmtDateTime = (s: string) =>
  new Date(s).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const toneOf = (s: PaymentRequest['status']): Tone =>
  s === 'verified' ? 'accent' : s === 'rejected' ? 'danger' : 'warning';

export default function BillingScreen() {
  const { theme } = useAppTheme();
  const [tab, setTab] = useState<Tab>('pending');
  const [rows, setRows] = useState<PaymentRequest[]>([]);
  const [all, setAll] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<PaymentRequest | null>(null);
  const [note, setNote] = useState('');
  const [working, setWorking] = useState<'verified' | 'rejected' | null>(null);
  const [notice, setNotice] = useState<{ tone: Tone; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (which: Tab) => {
    setLoading(true);
    const [list, everything] = await Promise.all([
      which === 'pending' ? Api.pendingPayments().catch(() => []) : Api.allPayments().catch(() => []),
      Api.allPayments().catch(() => [] as PaymentRequest[]),
    ]);
    setRows(list ?? []);
    setAll(everything ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(tab); }, [tab, load]);

  const totals = useMemo(() => ({
    pending: all.filter((r) => r.status === 'pending').length,
    collected: all.filter((r) => r.status === 'verified').reduce((a, r) => a + r.amount_inr, 0),
  }), [all]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      (r.gym_name ?? '').toLowerCase().includes(q) ||
      (r.submitted_by_email ?? '').toLowerCase().includes(q) ||
      r.utr.toLowerCase().includes(q));
  }, [rows, search]);

  const copyUtr = async (utr: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(utr);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch { /* UTR is on screen */ }
  };

  const review = async (action: 'verified' | 'rejected') => {
    if (!selected) return;
    setWorking(action);
    try {
      await Api.reviewPayment(selected.id, action, note.trim() || undefined);
      setNotice({
        tone: action === 'verified' ? 'accent' : 'warning',
        text: action === 'verified'
          ? `Approved ₹${selected.amount_inr.toLocaleString('en-IN')} from ${selected.gym_name ?? 'gym'}.`
          : `Rejected — ${selected.gym_name ?? 'the gym'}’s subscription was rolled back.`,
      });
      setSelected(null);
      setNote('');
      load(tab);
    } catch (e) {
      setNotice({ tone: 'danger', text: e instanceof ApiError ? e.message : (e as Error).message });
    } finally {
      setWorking(null);
    }
  };

  const sel = selected;

  return (
    <Screen>
      <PageHeader title="Billing" subtitle="UPI payments reported by gym owners" />

      {notice ? <Banner tone={notice.tone} title={notice.text} onPress={() => setNotice(null)} /> : null}

      <Row style={{ marginBottom: 14 }}>
        <StatTile icon="hourglass-outline" value={totals.pending} label="Awaiting review"
          valueColor={totals.pending ? theme.warning : undefined} />
        <StatTile icon="cash-outline" value={`₹${totals.collected.toLocaleString('en-IN')}`} label="Verified total" />
      </Row>

      <Segmented
        options={[
          { key: 'pending', label: 'To review', count: totals.pending },
          { key: 'all', label: 'All payments' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <SearchField value={search} onChangeText={setSearch} placeholder="Search gym, email or UTR" />

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={tab === 'pending' ? 'checkmark-done-outline' : 'receipt-outline'}
          title={search ? 'No matches' : tab === 'pending' ? 'All caught up' : 'No payments yet'}
          body={search ? undefined : tab === 'pending'
            ? 'Payments owners report will appear here for you to verify.'
            : 'Owners pay from their GymSync subscription screen.'}
        />
      ) : (
        <ListGroup>
          {filtered.map((r) => (
            <ListRow
              key={r.id}
              leading={<Avatar name={r.gym_name} />}
              title={r.gym_name ?? 'Unknown gym'}
              subtitle={`₹${r.amount_inr.toLocaleString('en-IN')} · ${r.utr} · ${fmtDateTime(r.submitted_at)}`}
              right={<StatusPill label={r.status} tone={toneOf(r.status)} />}
              onPress={() => { setSelected(r); setNote(''); }}
            />
          ))}
        </ListGroup>
      )}

      <Sheet
        visible={!!sel}
        onClose={() => setSelected(null)}
        title={sel ? `₹${sel.amount_inr.toLocaleString('en-IN')} · ${sel.gym_name ?? 'Gym'}` : ''}
        subtitle={sel?.status === 'pending'
          ? 'Match the UTR against your bank statement before approving.'
          : `Already ${sel?.status}`}
        footer={sel?.status === 'pending' ? (
          <Row>
            <Button label="Reject" variant="danger" style={{ flex: 1 }} loading={working === 'rejected'}
              disabled={!!working} onPress={() => review('rejected')} />
            <Button label="Approve" icon="checkmark" style={{ flex: 1 }} loading={working === 'verified'}
              disabled={!!working} onPress={() => review('verified')} />
          </Row>
        ) : undefined}
      >
        {sel ? (
          <>
            <ListGroup style={{ backgroundColor: theme.elevated, marginBottom: 14 }}>
              <ListRow
                icon="receipt-outline"
                iconTone="accent"
                title={sel.utr}
                subtitle="UTR / reference"
                chevron={false}
                right={Platform.OS === 'web'
                  ? <Button label={copied ? 'Copied' : 'Copy'} size="sm" variant="ghost"
                      icon={copied ? 'checkmark' : 'copy-outline'} onPress={() => copyUtr(sel.utr)} />
                  : undefined}
              />
              <ListRow icon="person-outline" title="Submitted by" subtitle={sel.submitted_by_email ?? '—'} />
              <ListRow icon="calendar-outline" title="Plan" subtitle={`${sel.plan_id} · ${sel.days} days`} />
              <ListRow icon="time-outline" title="Submitted" subtitle={fmtDateTime(sel.submitted_at)} />
            </ListGroup>
            {sel.status === 'pending' ? (
              <>
                <TextField label="Note to owner · optional" icon="chatbubble-outline" value={note}
                  onChangeText={setNote} placeholder="e.g. Amount didn’t match" />
                <Text style={[Type.caption, { color: theme.secondaryText, marginBottom: 6 }]}>
                  Rejecting rolls the gym’s subscription back to where it was before this payment.
                </Text>
              </>
            ) : sel.review_note ? (
              <View style={{ marginBottom: 6 }}>
                <Banner tone="neutral" icon="chatbubble-outline" title={sel.review_note} />
              </View>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
