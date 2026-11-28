import { supabase } from './supabase';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';

export class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api<T = unknown>(
  path: string,
  init: Omit<RequestInit, 'body'> & { body?: unknown } = {},
): Promise<T> {
  if (!BASE_URL) {
    throw new ApiError(0, 'EXPO_PUBLIC_API_BASE_URL is not set', null);
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(await authHeader()),
    ...(init.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (!res.ok) {
    const message =
      (data as any)?.error?.message ||
      (data as any)?.detail ||
      res.statusText ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, message, data);
  }
  return data as T;
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

// --- Typed helpers (extend as endpoints grow) ---

export const Api = {
  me: () => api<Profile>('/me'),
  updateMe: (patch: Partial<Profile>) => api<Profile>('/me', { method: 'PATCH', body: patch }),

  listGyms: () => api<Gym[]>('/gyms'),
  getGym: (id: string) => api<Gym>(`/gyms/${id}`),
  createGym: (body: Partial<Gym>) => api<Gym>('/gyms', { method: 'POST', body }),
  updateGym: (id: string, patch: Partial<Gym>) =>
    api<Gym>(`/gyms/${id}`, { method: 'PATCH', body: patch }),

  listPlans: (gymId?: string) =>
    api<Plan[]>(`/plans${gymId ? `?gym_id=${encodeURIComponent(gymId)}` : ''}`),
  createPlan: (body: Partial<Plan>) => api<Plan>('/plans', { method: 'POST', body }),
  updatePlan: (id: string, patch: Partial<Plan>) =>
    api<Plan>(`/plans/${id}`, { method: 'PATCH', body: patch }),

  listMembers: (params?: { gym_id?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.gym_id) q.set('gym_id', params.gym_id);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return api<Profile[]>(`/members${qs ? `?${qs}` : ''}`);
  },
  createMember: (body: { email: string; password: string; full_name: string; phone?: string }) =>
    api<Profile>('/members', { method: 'POST', body }),

  checkIn: (gym_id: string) =>
    api<Attendance>('/attendance/check-in', { method: 'POST', body: { gym_id, method: 'qr' } }),
  myAttendance: () => api<Attendance[]>('/attendance/me'),
  gymAttendance: (days = 30) => api<Attendance[]>(`/attendance/gym?days=${days}`),

  myMemberships: () => api<MembershipRow[]>('/memberships/me'),
  subscribe: (plan_id: string) =>
    api<Membership>('/memberships', { method: 'POST', body: { plan_id } }),
  listMemberships: (status: 'active' | 'expired' | 'all' = 'active') =>
    api<MembershipRow[]>(`/memberships?status=${status}`),

  getMyAppSubscription: () => api<AppSubscription>('/gyms/me/subscription'),
  renewMyAppSubscription: (plan_id: string) =>
    api<AppSubscription>('/gyms/me/subscription/renew', { method: 'POST', body: { plan_id } }),

  listClasses: () => api<GymClass[]>('/classes'),
  createClass: (body: { name: string; start_time: string; end_time: string; capacity?: number }) =>
    api<GymClass>('/classes', { method: 'POST', body }),
  deleteClass: (id: string) => api<void>(`/classes/${id}`, { method: 'DELETE' }),

  listHolidays: (year?: number, month?: number) => {
    const q = new URLSearchParams();
    if (year) q.set('year', String(year));
    if (month) q.set('month', String(month));
    const qs = q.toString();
    return api<GymHoliday[]>(`/holidays${qs ? `?${qs}` : ''}`);
  },
  createHoliday: (body: { date: string; title: string; description?: string }) =>
    api<GymHoliday>('/holidays', { method: 'POST', body }),
  deleteHoliday: (id: string) => api<void>(`/holidays/${id}`, { method: 'DELETE' }),

  setupOwner: (body: { gym_name: string; address?: string; phone?: string; email?: string }) =>
    api<Profile>('/onboarding/owner', { method: 'POST', body }),
  joinGym: (join_code: string) =>
    api<Profile>('/onboarding/join', { method: 'POST', body: { join_code } }),
};

export interface GymHoliday {
  id: string;
  gym_id: string;
  date: string;
  title: string;
  description?: string | null;
  created_at: string;
}

export interface PublicHoliday {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
  global?: boolean;
  types?: string[];
}

export async function fetchPublicHolidaysIN(year: number): Promise<PublicHoliday[]> {
  try {
    const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/IN`);
    if (!res.ok) return [];
    return (await res.json()) as PublicHoliday[];
  } catch {
    return [];
  }
}

export interface GymClass {
  id: string;
  gym_id: string;
  name: string;
  start_time: string;
  end_time: string;
  capacity: number;
  trainer_id?: string | null;
}

export interface AppSubscriptionPlan {
  id: string;
  name: string;
  days: number;
  price_inr: number;
}

export interface AppSubscription {
  gym_id: string;
  ends_at: string | null;
  days_remaining: number;
  is_active: boolean;
  plans: AppSubscriptionPlan[];
}

export interface Membership {
  id: string;
  member_id: string;
  plan_id: string;
  gym_id: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'expired' | 'paused' | 'cancelled';
}

export interface MembershipRow extends Membership {
  plan_name?: string | null;
  plan_price_cents?: number | null;
  plan_currency?: string | null;
  member_name?: string | null;
  member_email?: string | null;
}

export type Role = 'member' | 'admin' | 'super_admin';

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface Profile {
  id: string;
  email?: string | null;
  full_name?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  gender?: Gender | null;
  role: Role;
  gym_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Gym {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
  status: 'active' | 'suspended' | 'trial';
  join_code?: string | null;
}

export interface Plan {
  id: string;
  gym_id: string;
  name: string;
  price_cents: number;
  currency: string;
  duration_days: number;
  active: boolean;
}

export interface Attendance {
  id: string;
  gym_id: string;
  member_id: string;
  checked_in_at: string;
  checked_out_at?: string | null;
  method: 'qr' | 'manual' | 'biometric';
}
