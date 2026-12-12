import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Api, AppSubscription, GymHoliday, MembershipRow } from '@/lib/api';
import {
  EmptyState,
  ListGroup,
  ListRow,
  Loading,
  Screen,
  SectionHeader,
  TopBar,
  type IconName,
  type Tone,
} from '@/components/ui/kit';

type Notice = {
  id: string;
  title: string;
  body: string;
  tone: Tone;
  icon: IconName;
  route: string;
};

const DAY = 86400000;
const daysUntil = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);
const URGENT: Tone[] = ['danger', 'warning'];

export default function NotificationsScreen() {
  const [loading, setLoading] = useState(true);
  const [notices, setNotices] = useState<Notice[]>([]);

  const load = useCallback(async () => {
    const [memsRes, subRes, holRes] = await Promise.allSettled([
      Api.listMemberships('active'),
      Api.getMyAppSubscription(),
      Api.listHolidays(),
    ]);
    const mems: MembershipRow[] = memsRes.status === 'fulfilled' ? memsRes.value ?? [] : [];
    const sub: AppSubscription | null = subRes.status === 'fulfilled' ? subRes.value : null;
    const holidays: GymHoliday[] = holRes.status === 'fulfilled' ? holRes.value ?? [] : [];

    const out: Notice[] = [];

    if (sub && sub.days_remaining <= 7) {
      const gone = sub.days_remaining <= 0;
      out.push({
        id: 'app-sub',
        title: gone ? 'GymSync subscription expired' : `GymSync subscription ends in ${sub.days_remaining} days`,
        body: gone ? 'Renew to keep using the app.' : 'Renew early — unused days stack on top.',
        tone: gone ? 'danger' : 'warning',
        icon: 'card-outline',
        route: '/(admin-pages)/subscription',
      });
    }

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    for (const h of holidays) {
      if (h.date < todayStr) continue;
      const left = daysUntil(`${h.date}T00:00:00`);
      const when = left <= 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`;
      out.push({
        id: `hol-${h.id}`,
        title: `Gym closed ${when}`,
        body: h.title,
        tone: left <= 2 ? 'warning' : 'info',
        icon: 'calendar-outline',
        route: '/(admin-pages)/calendar',
      });
    }

    for (const m of mems) {
      const who = m.member_name || m.member_email || 'A member';
      const plan = m.plan_name ? ` · ${m.plan_name}` : '';
      const left = daysUntil(m.end_date);
      if (new Date(m.start_date).toDateString() === today.toDateString()) {
        out.push({
          id: `new-${m.id}`, title: `${who} subscribed`, body: `Started today${plan}`,
          tone: 'accent', icon: 'person-add-outline', route: '/(admin-pages)/renewals',
        });
      } else if (left <= 0) {
        out.push({
          id: `exp-${m.id}`, title: `${who}’s membership ended`, body: `Nudge them to renew${plan}`,
          tone: 'danger', icon: 'alert-circle-outline', route: '/(admin-pages)/renewals',
        });
      } else if (left <= 7) {
        out.push({
          id: `soon-${m.id}`, title: `${who}’s plan ends in ${left} day${left === 1 ? '' : 's'}`,
          body: `Remind them to renew${plan}`,
          tone: 'warning', icon: 'time-outline', route: '/(admin-pages)/renewals',
        });
      }
    }

    setNotices(out);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const urgent = notices.filter((n) => URGENT.includes(n.tone));
  const updates = notices.filter((n) => !URGENT.includes(n.tone));

  const group = (items: Notice[]) => (
    <ListGroup style={{ marginBottom: 18 }}>
      {items.map((n) => (
        <ListRow key={n.id} icon={n.icon} iconTone={n.tone} title={n.title} subtitle={n.body}
          onPress={() => router.push(n.route as any)} />
      ))}
    </ListGroup>
  );

  return (
    <Screen>
      <TopBar title="Notifications" backTo="/(admin)/dashboard" />
      {loading ? (
        <Loading />
      ) : notices.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="You’re all caught up"
          body="Expiring memberships, new sign-ups, closures and subscription alerts will show up here."
        />
      ) : (
        <>
          {urgent.length > 0 && <SectionHeader title="Needs attention" />}
          {urgent.length > 0 && group(urgent)}
          {updates.length > 0 && <SectionHeader title="Updates" />}
          {updates.length > 0 && group(updates)}
        </>
      )}
    </Screen>
  );
}
