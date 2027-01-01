import {
  type ChatFilters,
  STAY_STATUSES,
  MESSAGE_STATUSES,
} from '@/lib/chat-filters';
import type { ChatFilterOptions } from '@/lib/conversations-api';

interface Chip {
  key: string;
  label: string;
  /** The filter state with just this chip removed. */
  next: ChatFilters;
}

function shortDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function rangeLabel(from?: string, to?: string) {
  if (from && to) return `${shortDate(from)} – ${shortDate(to)}`;
  if (from) return `from ${shortDate(from)}`;
  return `until ${shortDate(to)}`;
}

/**
 * Describe the active filters as removable chips, so a filter can always be
 * dropped without reopening the panel that set it.
 */
export function describeFilters(filters: ChatFilters, options?: ChatFilterOptions | null): Chip[] {
  const chips: Chip[] = [];
  const drop = (patch: Partial<ChatFilters>): ChatFilters => ({
    ...filters,
    ...patch,
    // Removing any single filter means the state no longer matches a quick filter.
    quick: 'all',
  });

  if (filters.search) {
    chips.push({ key: 'search', label: `Search: "${filters.search}"`, next: drop({ search: '' }) });
  }

  for (const id of filters.listingIds) {
    const name = options?.listings.find((l) => l.id === id)?.name ?? 'Listing';
    chips.push({
      key: `listing:${id}`,
      label: `Listing: ${name}`,
      next: drop({ listingIds: filters.listingIds.filter((v) => v !== id) }),
    });
  }

  for (const status of filters.reservationStatuses) {
    chips.push({
      key: `status:${status}`,
      label: `Status: ${status}`,
      next: drop({ reservationStatuses: filters.reservationStatuses.filter((v) => v !== status) }),
    });
  }

  for (const status of filters.stayStatuses) {
    const label = STAY_STATUSES.find((s) => s.value === status)?.label ?? status;
    chips.push({
      key: `stay:${status}`,
      label,
      next: drop({ stayStatuses: filters.stayStatuses.filter((v) => v !== status) }),
    });
  }

  for (const channel of filters.channels) {
    chips.push({
      key: `channel:${channel}`,
      label: `Channel: ${channel}`,
      next: drop({ channels: filters.channels.filter((v) => v !== channel) }),
    });
  }

  for (const mood of filters.moods) {
    chips.push({
      key: `mood:${mood}`,
      label: mood,
      next: drop({ moods: filters.moods.filter((v) => v !== mood) }),
    });
  }

  for (const status of filters.messageStatuses) {
    const label = MESSAGE_STATUSES.find((s) => s.value === status)?.label ?? status;
    chips.push({
      key: `message:${status}`,
      label,
      next: drop({ messageStatuses: filters.messageStatuses.filter((v) => v !== status) }),
    });
  }

  for (const pr of filters.priorities ?? []) {
    chips.push({
      key: `priority:${pr}`,
      label: `Priority: ${pr === 'low' ? 'can wait' : pr}`,
      next: drop({ priorities: filters.priorities.filter((v) => v !== pr) }),
    });
  }

  for (const id of filters.assignedTo) {
    const name =
      id === 'unassigned'
        ? 'Unassigned'
        : (options?.teamMembers.find((m) => m.id === id)?.name ?? 'Team member');
    chips.push({
      key: `assigned:${id}`,
      label: `Assigned: ${name}`,
      next: drop({ assignedTo: filters.assignedTo.filter((v) => v !== id) }),
    });
  }

  if (filters.checkInFrom || filters.checkInTo) {
    chips.push({
      key: 'checkin',
      label: `Check-in: ${rangeLabel(filters.checkInFrom, filters.checkInTo)}`,
      next: drop({ checkInFrom: undefined, checkInTo: undefined }),
    });
  }

  if (filters.checkOutFrom || filters.checkOutTo) {
    chips.push({
      key: 'checkout',
      label: `Check-out: ${rangeLabel(filters.checkOutFrom, filters.checkOutTo)}`,
      next: drop({ checkOutFrom: undefined, checkOutTo: undefined }),
    });
  }

  if (filters.stayFrom || filters.stayTo) {
    chips.push({
      key: 'stay',
      label: `Staying: ${rangeLabel(filters.stayFrom, filters.stayTo)}`,
      next: drop({ stayFrom: undefined, stayTo: undefined }),
    });
  }

  if (filters.reservationId) {
    chips.push({
      key: 'reservationId',
      label: `Reservation: ${filters.reservationId}`,
      next: drop({ reservationId: undefined }),
    });
  }

  if (filters.hasIssueAlert) {
    chips.push({ key: 'issue', label: 'Has issue alert', next: drop({ hasIssueAlert: false }) });
  }
  if (filters.needsAttention) {
    chips.push({ key: 'attention', label: 'Needs attention', next: drop({ needsAttention: false }) });
  }
  if (filters.earlyCheckin) {
    chips.push({ key: 'early', label: 'Early check-in', next: drop({ earlyCheckin: false }) });
  }
  if (filters.lateCheckout) {
    chips.push({ key: 'late', label: 'Late check-out', next: drop({ lateCheckout: false }) });
  }

  return chips;
}
