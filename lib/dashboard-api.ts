import apiClient from './api-client';
import type { MyWork } from './teamwork-api';

export type RangeKey = 'today' | 'week' | 'month';
/** Kinds a person can add. The server adds 'contract' from owner agreements. */
export type DeadlineKind = 'claim' | 'owner_statement' | 'permit' | 'other';

export interface Deadline {
  id: string;
  title: string;
  kind: DeadlineKind | 'contract';
  dueDate: string;
  /** Set when StayIV worked the deadline out itself: it clears once that work is done. */
  link: string | null;
}

export interface RankedHome {
  id: string;
  name: string;
  income: number;
  percent: number;
  openIssues: number;
  rating: number | null;
}

export interface OwnerRow {
  id: string;
  name: string;
  homes: string[];
  percent: number;
  income: number;
  change: number | null;
  reply: { title: string; amount: number | null; since: string } | null;
  approval: { title: string; amount: number | null; since: string } | null;
}

/** A section is null when this user has no permission to see it. */
export interface DashboardOverview {
  today: string;
  range: { key: RangeKey; start: string; end: string };
  hasReservations: boolean;
  occupancy: {
    homes: number;
    nights: { date: string; booked: number }[];
    tonight: number;
    next7: number;
    next30: number;
  } | null;
  revenue: {
    amount: number;
    before: number;
    change: number | null;
    previous: { start: string; end: string };
    month: {
      start: string;
      lastStart: string;
      todayIndex: number;
      current: number[];
      last: number[];
    };
  } | null;
  profit: {
    hasLedger: boolean;
    income: number;
    costs: number;
    profit: number;
    breakdown: { name: string; amount: number }[];
  } | null;
  channels: { name: string; count: number }[] | null;
  properties: { best: RankedHome[]; worst: RankedHome[] } | null;
  owners: { waitingForUs: number; waitingForThem: number; rows: OwnerRow[] } | null;
  tomorrow: {
    date: string;
    arrivals: number;
    risks: {
      id: string;
      propertyName: string | null;
      guestName: string | null;
      sameDayTurnover: boolean;
      openIssues: number;
    }[];
  } | null;
  waiting: {
    total: number;
    inquiries: number;
    items: {
      id: string;
      link: string;
      type: 'reservation' | 'inquiry';
      guestName: string | null;
      propertyName: string | null;
      since: string;
      message: string | null;
      handler: string | null;
    }[];
  } | null;
  forYou: MyWork;
  activity:
    | { id: string; at: string; who: string | null; action: string; subject: string | null }[]
    | null;
  teamChat: {
    unread: number;
    mentions: number;
    items: {
      id: string;
      name: string;
      message: string;
      from: string | null;
      unread: number;
      mentions: number;
    }[];
  };
  deadlines: Deadline[] | null;
  onShift: { id: string; name: string; job: string }[];
}

export interface DashboardReviews {
  average: number | null;
  count: number;
  recent: number;
  homes: number;
  failedHomes: number;
  latest: { id: string; rating: number; text: string; propertyName: string; reviewedAt: string }[];
}

/** The viewer's own calendar date. toISOString() would give tomorrow's date in the evening. */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const when = () => ({ today: localToday(), tz: new Date().getTimezoneOffset() });

export const dashboardApi = {
  async overview(range: RangeKey): Promise<DashboardOverview> {
    const res = await apiClient.get('/dashboard/overview', { params: { ...when(), range } });
    return res.data.data;
  },
  async summary(): Promise<{ text: string | null; ai: boolean }> {
    const res = await apiClient.get('/dashboard/summary', { params: when() });
    return res.data.data;
  },
  async reviews(): Promise<DashboardReviews> {
    const res = await apiClient.get('/dashboard/reviews');
    return res.data.data;
  },
  async addDeadline(data: { title: string; kind: DeadlineKind; dueDate: string }): Promise<void> {
    await apiClient.post('/dashboard/deadlines', data);
  },
  async setDeadline(id: string, status: 'open' | 'done'): Promise<void> {
    await apiClient.put(`/dashboard/deadlines/${id}`, { status });
  },
};
