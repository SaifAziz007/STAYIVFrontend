'use client';

import { SlidersHorizontal, X } from 'lucide-react';
import { describeFilters } from '@/components/chats/active-filter-chips';
import { EMPTY_FILTERS, QUICK_FILTERS, UNASSIGNED, type ChatFilters, type SortKey } from '@/lib/chat-filters';
import type { ChatFilterOptions } from '@/lib/conversations-api';
import { Picker, SearchBox } from './picker';

const STAYS = [
  { value: 'hosting', label: 'In the home now' },
  { value: 'checkins_today', label: 'Arriving today' },
  { value: 'checkouts_today', label: 'Leaving today' },
  { value: 'checkins_tomorrow', label: 'Arriving tomorrow' },
  { value: 'checkouts_tomorrow', label: 'Leaving tomorrow' },
  { value: 'upcoming', label: 'Coming up' },
  { value: 'no_reservation', label: 'Asking, not booked yet' },
  { value: 'checked_out', label: 'Stay is over' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUSES: { value: string; label: string; patch: Partial<ChatFilters> }[] = [
  { value: 'reply', label: 'Needs a reply', patch: { messageStatuses: ['awaiting_reply'] } },
  { value: 'unread', label: 'Unread', patch: { messageStatuses: ['unread'] } },
  { value: 'urgent', label: 'Urgent', patch: { priorities: ['critical', 'high'] } },
  { value: 'replied', label: 'We answered last', patch: { messageStatuses: ['replied'] } },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'needs_reply', label: 'Needs a reply first' },
  { value: 'recent', label: 'Newest message' },
  { value: 'oldest', label: 'Oldest message' },
  { value: 'checkin_soonest', label: 'Next arrival' },
  { value: 'checkout_soonest', label: 'Next departure' },
  { value: 'guest_az', label: 'Guest name' },
];

const CHANNEL_NAMES: Record<string, string> = {
  airbnb: 'Airbnb',
  booking: 'Booking.com',
  'booking.com': 'Booking.com',
  vrbo: 'Vrbo',
  homeaway: 'Vrbo',
  direct: 'Direct',
};
const channelName = (value: string) => CHANNEL_NAMES[value.toLowerCase()] ?? value;

const same = (a: string[], b: string[] = []) => a.length === b.length && a.every((v) => b.includes(v));

export function InboxFilters({
  filters,
  options,
  onChange,
  onMore,
}: {
  filters: ChatFilters;
  options: ChatFilterOptions | null;
  onChange: (filters: ChatFilters) => void;
  onMore: () => void;
}) {
  const status = STATUSES.find(
    (s) => same(filters.messageStatuses, s.patch.messageStatuses) && same(filters.priorities, s.patch.priorities),
  );
  const stay = STAYS.find((s) => s.value === filters.quick);

  const pickStay = ([value]: string[]) => {
    const quick = QUICK_FILTERS.find((q) => q.value === value);
    onChange({
      ...filters,
      stayStatuses: [],
      checkInFrom: undefined,
      checkInTo: undefined,
      checkOutFrom: undefined,
      checkOutTo: undefined,
      ...quick?.build(new Date()),
      quick: value ?? 'all',
    });
  };

  // Only what the dropdowns above do not already say.
  const shownAbove = (key: string) =>
    /^(search|listing:|channel:|assigned:)/.test(key) ||
    (!!status && /^(message:|priority:)/.test(key)) ||
    (!!stay && /^(stay:|checkin$|checkout$)/.test(key));
  const chips = describeFilters(filters, options).filter((chip) => !shownAbove(chip.key));
  const any = describeFilters(filters, options).length > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchBox
        value={filters.search}
        onChange={(search) => onChange({ ...filters, search })}
        placeholder="Search guest, home or code"
        className="w-64"
      />
      <Picker label="Stay" any="Any stay" choices={STAYS} selected={stay ? [stay.value] : []} onChange={pickStay} />
      <Picker
        label="Status"
        any="Any status"
        choices={STATUSES}
        selected={status ? [status.value] : []}
        onChange={([value]) =>
          onChange({
            ...filters,
            messageStatuses: [],
            priorities: [],
            ...STATUSES.find((s) => s.value === value)?.patch,
          })
        }
      />
      <Picker
        label="Home"
        any="Every home"
        multiple
        choices={(options?.listings ?? []).map((l) => ({ value: l.id, label: l.name, count: l.count }))}
        selected={filters.listingIds}
        onChange={(listingIds) => onChange({ ...filters, listingIds })}
      />
      <Picker
        label="Channel"
        any="Every channel"
        multiple
        choices={(options?.channels ?? []).map((c) => ({ value: c.value, label: channelName(c.value), count: c.count }))}
        selected={filters.channels}
        onChange={(channels) => onChange({ ...filters, channels })}
      />
      <Picker
        label="Handled by"
        any="Anyone"
        multiple
        choices={[
          { value: UNASSIGNED, label: 'Nobody yet' },
          ...(options?.teamMembers ?? []).map((m) => ({ value: m.id, label: m.name || m.email })),
        ]}
        selected={filters.assignedTo}
        onChange={(assignedTo) => onChange({ ...filters, assignedTo })}
      />
      <button
        type="button"
        onClick={onMore}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-dashed border-[var(--cc-bar)] px-4 text-[15px] hover:bg-[var(--cc-sky)]"
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Add filter
      </button>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          aria-label={`Remove filter ${chip.label}`}
          onClick={() => onChange({ ...chip.next, quick: filters.quick })}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--cc-teal)] bg-[var(--cc-sky)] px-4 text-[15px] font-semibold"
        >
          {chip.label}
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ))}
      {any ? (
        <button
          type="button"
          onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}
          className="h-10 px-2 text-[15px] font-semibold underline underline-offset-4"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}

export function InboxSort({ filters, onChange }: { filters: ChatFilters; onChange: (filters: ChatFilters) => void }) {
  return (
    <Picker
      label="Sort"
      any={null}
      choices={SORTS}
      selected={[filters.sort]}
      onChange={([sort]) => onChange({ ...filters, sort: sort as SortKey })}
    />
  );
}
