import { MOODS } from './chat-mood-config';

export const STAY_STATUSES = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'hosting', label: 'Currently Hosting' },
  { value: 'checked_out', label: 'Checked Out' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_reservation', label: 'No Reservation' },
] as const;
export type StayStatus = (typeof STAY_STATUSES)[number]['value'];

export const MESSAGE_STATUSES = [
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
  { value: 'awaiting_reply', label: 'Awaiting Reply' },
  { value: 'replied', label: 'Replied' },
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number]['value'];

export const SORT_OPTIONS = [
  { value: 'needs_reply', label: 'Needs Reply First' },
  { value: 'recent', label: 'Most Recent Activity' },
  { value: 'oldest', label: 'Oldest Activity' },
  { value: 'checkin_soonest', label: 'Check-in Soonest' },
  { value: 'checkout_soonest', label: 'Check-out Soonest' },
  { value: 'guest_az', label: 'Guest Name A–Z' },
  { value: 'guest_za', label: 'Guest Name Z–A' },
  { value: 'unread_first', label: 'Unread First' },
] as const;
export type SortKey = (typeof SORT_OPTIONS)[number]['value'];

export const UNASSIGNED = 'unassigned';

export interface ChatFilters {
  search: string;
  listingIds: string[];
  reservationStatuses: string[];
  stayStatuses: StayStatus[];
  channels: string[];
  moods: string[];
  messageStatuses: MessageStatus[];
  assignedTo: string[];
  /** critical / high / normal — set by AI triage or by hand. */
  priorities: string[];
  checkInFrom?: string;
  checkInTo?: string;
  checkOutFrom?: string;
  checkOutTo?: string;
  stayFrom?: string;
  stayTo?: string;
  reservationId?: string;
  hasIssueAlert: boolean;
  needsAttention: boolean;
  /** Guest asked for an early check-in / late check-out (from the AI pass). */
  earlyCheckin: boolean;
  lateCheckout: boolean;
  sort: SortKey;
  /** Which quick-filter button is lit, purely for presentation. */
  quick: string;
}

export const EMPTY_FILTERS: ChatFilters = {
  search: '',
  listingIds: [],
  reservationStatuses: [],
  stayStatuses: [],
  channels: [],
  moods: [],
  messageStatuses: [],
  assignedTo: [],
  priorities: [],
  hasIssueAlert: false,
  needsAttention: false,
  earlyCheckin: false,
  lateCheckout: false,
  sort: 'needs_reply',
  quick: 'all',
};

// --- date helpers -----------------------------------------------------------
//
// Date buckets are resolved here, in the browser, and sent to the server as
// explicit instants. That keeps "today" correct across midnight and DST for
// the person looking at the screen, instead of the server guessing. A
// per-property timezone would need an account-level setting the API does not
// expose yet.

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export const DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'next_7', label: 'Next 7 Days' },
  { value: 'next_14', label: 'Next 14 Days' },
  { value: 'next_30', label: 'Next 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'next_month', label: 'Next Month' },
  { value: 'custom', label: 'Custom Range' },
] as const;
export type DatePreset = (typeof DATE_PRESETS)[number]['value'];

/** Resolve a preset to inclusive ISO instants in the viewer's timezone. */
export function resolvePreset(preset: DatePreset, now = new Date()): { from: string; to: string } | null {
  const today = startOfDay(now);

  switch (preset) {
    case 'today':
      return { from: today.toISOString(), to: endOfDay(now).toISOString() };
    case 'tomorrow': {
      const d = addDays(today, 1);
      return { from: d.toISOString(), to: endOfDay(d).toISOString() };
    }
    case 'yesterday': {
      const d = addDays(today, -1);
      return { from: d.toISOString(), to: endOfDay(d).toISOString() };
    }
    case 'this_week': {
      // Monday-start week, matching the rest of the app.
      const day = now.getDay();
      const monday = addDays(today, day === 0 ? -6 : 1 - day);
      return { from: monday.toISOString(), to: endOfDay(addDays(monday, 6)).toISOString() };
    }
    case 'next_7':
      return { from: today.toISOString(), to: endOfDay(addDays(today, 6)).toISOString() };
    case 'next_14':
      return { from: today.toISOString(), to: endOfDay(addDays(today, 13)).toISOString() };
    case 'next_30':
      return { from: today.toISOString(), to: endOfDay(addDays(today, 29)).toISOString() };
    case 'this_month': {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { from: first.toISOString(), to: endOfDay(last).toISOString() };
    }
    case 'next_month': {
      const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 2, 0);
      return { from: first.toISOString(), to: endOfDay(last).toISOString() };
    }
    default:
      return null;
  }
}

/** Inclusive instants for a `YYYY-MM-DD` pair from the date inputs. */
export function resolveCustomRange(from?: string, to?: string) {
  return {
    from: from ? startOfDay(new Date(`${from}T00:00:00`)).toISOString() : undefined,
    to: to ? endOfDay(new Date(`${to}T00:00:00`)).toISOString() : undefined,
  };
}

export const MOOD_OPTIONS = MOODS.map((mood) => ({ value: mood, label: mood }));

// --- quick filters ----------------------------------------------------------

export interface QuickFilter {
  value: string;
  label: string;
  /** Patch applied on top of cleared filters. Resolved against "now" on click. */
  build: (now: Date) => Partial<ChatFilters>;
}

export const QUICK_FILTERS: QuickFilter[] = [
  { value: 'all', label: 'All', build: () => ({}) },
  { value: 'hosting', label: 'Currently Hosting', build: () => ({ stayStatuses: ['hosting'] }) },
  {
    value: 'checkins_today',
    label: 'Check-ins Today',
    build: (now) => {
      const r = resolvePreset('today', now)!;
      return { checkInFrom: r.from, checkInTo: r.to };
    },
  },
  {
    value: 'checkouts_today',
    label: 'Check-outs Today',
    build: (now) => {
      const r = resolvePreset('today', now)!;
      return { checkOutFrom: r.from, checkOutTo: r.to };
    },
  },
  {
    value: 'checkins_tomorrow',
    label: 'Check-ins Tomorrow',
    build: (now) => {
      const r = resolvePreset('tomorrow', now)!;
      return { checkInFrom: r.from, checkInTo: r.to };
    },
  },
  {
    value: 'checkouts_tomorrow',
    label: 'Check-outs Tomorrow',
    build: (now) => {
      const r = resolvePreset('tomorrow', now)!;
      return { checkOutFrom: r.from, checkOutTo: r.to };
    },
  },
  { value: 'upcoming', label: 'Upcoming', build: () => ({ stayStatuses: ['upcoming'] }) },
  { value: 'checked_out', label: 'Checked Out', build: () => ({ stayStatuses: ['checked_out'] }) },
  { value: 'critical', label: 'Critical', build: () => ({ priorities: ['critical', 'high'] }) },
  { value: 'unread', label: 'Unread', build: () => ({ messageStatuses: ['unread'] }) },
  { value: 'needs_attention', label: 'Needs Attention', build: () => ({ needsAttention: true }) },
  { value: 'cancelled', label: 'Cancelled', build: () => ({ stayStatuses: ['cancelled'] }) },
  {
    value: 'no_reservation',
    label: 'No Reservation',
    build: () => ({ stayStatuses: ['no_reservation'] }),
  },
];

/**
 * Apply a quick filter. Quick filters are shortcuts for a whole filter state,
 * so one is active at a time — but the search box survives, since narrowing a
 * quick filter by name is the common follow-up.
 */
export function applyQuickFilter(current: ChatFilters, value: string, now = new Date()): ChatFilters {
  const quick = QUICK_FILTERS.find((q) => q.value === value) ?? QUICK_FILTERS[0];
  return {
    ...EMPTY_FILTERS,
    search: current.search,
    sort: current.sort,
    quick: quick.value,
    ...quick.build(now),
  };
}

// --- URL persistence --------------------------------------------------------

const LIST_KEYS = [
  'listingIds',
  'reservationStatuses',
  'stayStatuses',
  'channels',
  'moods',
  'messageStatuses',
  'assignedTo',
  'priorities',
] as const;

const SCALAR_KEYS = [
  'search',
  'checkInFrom',
  'checkInTo',
  'checkOutFrom',
  'checkOutTo',
  'stayFrom',
  'stayTo',
  'reservationId',
] as const;

/**
 * Encode filters into query params so a filtered view can be refreshed,
 * shared and navigated back to. Only ids and enum values go in the URL — never
 * guest details beyond what the user typed into the search box themselves.
 */
export function filtersToSearchParams(filters: ChatFilters, extra?: Record<string, string>) {
  const params = new URLSearchParams();

  for (const key of LIST_KEYS) {
    const value = filters[key] as string[];
    if (value?.length) params.set(key, value.join(','));
  }
  for (const key of SCALAR_KEYS) {
    const value = filters[key] as string | undefined;
    if (value) params.set(key, value);
  }
  if (filters.hasIssueAlert) params.set('hasIssueAlert', 'true');
  if (filters.needsAttention) params.set('needsAttention', 'true');
  if (filters.earlyCheckin) params.set('earlyCheckin', 'true');
  if (filters.lateCheckout) params.set('lateCheckout', 'true');
  if (filters.sort && filters.sort !== EMPTY_FILTERS.sort) params.set('sort', filters.sort);
  if (filters.quick && filters.quick !== 'all') params.set('quick', filters.quick);

  for (const [key, value] of Object.entries(extra ?? {})) {
    if (value) params.set(key, value);
  }
  return params;
}

export function filtersFromSearchParams(params: URLSearchParams): ChatFilters {
  const list = (key: string) => {
    const raw = params.get(key);
    return raw ? raw.split(',').map((v) => v.trim()).filter(Boolean) : [];
  };

  return {
    ...EMPTY_FILTERS,
    search: params.get('search') ?? '',
    listingIds: list('listingIds'),
    reservationStatuses: list('reservationStatuses'),
    stayStatuses: list('stayStatuses') as StayStatus[],
    channels: list('channels'),
    moods: list('moods'),
    messageStatuses: list('messageStatuses') as MessageStatus[],
    assignedTo: list('assignedTo'),
    priorities: list('priorities'),
    checkInFrom: params.get('checkInFrom') ?? undefined,
    checkInTo: params.get('checkInTo') ?? undefined,
    checkOutFrom: params.get('checkOutFrom') ?? undefined,
    checkOutTo: params.get('checkOutTo') ?? undefined,
    stayFrom: params.get('stayFrom') ?? undefined,
    stayTo: params.get('stayTo') ?? undefined,
    reservationId: params.get('reservationId') ?? undefined,
    hasIssueAlert: params.get('hasIssueAlert') === 'true',
    needsAttention: params.get('needsAttention') === 'true',
    earlyCheckin: params.get('earlyCheckin') === 'true',
    lateCheckout: params.get('lateCheckout') === 'true',
    sort: (params.get('sort') as SortKey) ?? EMPTY_FILTERS.sort,
    quick: params.get('quick') ?? 'all',
  };
}

/** Anything other than sort / quick-filter presentation counts as filtering. */
export function hasActiveFilters(filters: ChatFilters): boolean {
  return (
    !!filters.search ||
    LIST_KEYS.some((key) => (filters[key] as string[])?.length) ||
    SCALAR_KEYS.some((key) => key !== 'search' && !!filters[key]) ||
    filters.hasIssueAlert ||
    filters.needsAttention ||
    filters.earlyCheckin ||
    filters.lateCheckout
  );
}
