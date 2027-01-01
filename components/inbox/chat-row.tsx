import { elapsed, Face, formatDay } from '@/components/dashboard/ui';
import { ChannelMark } from '@/components/calendar/home-row';
import { conversationKey, guestNameOf } from '@/components/chats/chat-triage';
import type { Conversation } from '@/lib/conversations-api';
import type { Previews } from '@/lib/inbox-api';
import { cn } from '@/lib/utils';

/** Fields the list sends that the shared type does not name. */
type Row = Conversation & {
  propertyName?: string | null;
  priority?: string | null;
  lastMessageSenderType?: string | null;
  unread?: boolean;
  assignedToId?: string | null;
};

const CHANNELS: Record<string, string> = {
  airbnb: 'Airbnb',
  booking: 'Booking.com',
  'booking.com': 'Booking.com',
  vrbo: 'Vrbo',
  homeaway: 'Vrbo',
  direct: 'Direct',
};

/** The booking system's own text has the home's date; our columns are in UTC. */
function stayDates(c: Conversation): string | null {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(c.rawData) as Record<string, unknown>;
  } catch {
    // Falls back to the columns below.
  }
  const day = (value: unknown) => (/^\d{4}-\d\d-\d\d/.test(String(value)) ? String(value).slice(0, 10) : null);
  const from = day(raw.arrival_date) ?? day(c.arrivalDate);
  const to = day(raw.departure_date) ?? day(c.departureDate);
  return from && to ? `${formatDay(from)} to ${formatDay(to)}` : null;
}

export function ChatRow({
  chat,
  preview,
  handler,
  now,
  selected,
  wide,
  onOpen,
}: {
  chat: Conversation;
  preview?: Previews[string];
  handler: string | null;
  now: number;
  selected: boolean;
  /** The list has the page to itself. */
  wide: boolean;
  onOpen: () => void;
}) {
  const c = chat as Row;
  const name = guestNameOf(c);
  const waiting = c.lastMessageSenderType === 'guest' && c.priority !== 'low';
  const dates = stayDates(c);
  const time = c.lastMessageAt && now ? elapsed(c.lastMessageAt, now) : '';
  const text = preview?.text ? `${preview.from === 'host' ? 'You: ' : ''}${preview.text}` : 'No messages yet';

  const when = (
    <span className={cn('shrink-0 whitespace-nowrap text-sm', waiting ? 'font-semibold text-[var(--cc-hot)]' : 'text-[var(--cc-mute)]')}>
      {waiting ? `Waiting ${time}` : time}
    </span>
  );
  const channel = CHANNELS[c.platform?.toLowerCase()] ?? 'Other';
  const asking = c.type === 'inquiry';
  const title = (
    <span className="flex min-w-0 items-center gap-2">
      {c.unread ? (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--cc-teal)]">
          <span className="sr-only">Unread</span>
        </span>
      ) : null}
      <span className={cn('truncate', c.unread ? 'font-bold' : 'font-semibold')}>{name}</span>
      {c.priority === 'critical' ? (
        <span className="shrink-0 rounded-full bg-[var(--cc-rose)] px-2 py-0.5 text-xs font-semibold text-[var(--cc-hot)]">
          Urgent
        </span>
      ) : null}
    </span>
  );

  return (
    <button
      type="button"
      onClick={onOpen}
      data-chat={conversationKey(c)}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full gap-4 rounded-xl px-4 py-4 text-left hover:bg-[var(--cc-sky)]',
        selected && 'bg-[var(--cc-sky)]',
        wide ? 'items-center' : 'items-start',
      )}
    >
      <Face name={name} />
      {wide ? (
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,13rem)_minmax(0,1fr)] items-center gap-x-6 gap-y-1 xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_10.5rem_6.5rem_6.5rem]">
          <span className="min-w-0">
            {title}
            <span className="block truncate text-sm text-[var(--cc-mute)]">{c.propertyName}</span>
          </span>
          <span className={cn('line-clamp-2', !waiting && 'text-[var(--cc-mute)]')}>{text}</span>
          <span className="flex min-w-0 items-start gap-2 text-sm max-xl:hidden">
            <span className="mt-px">
              <ChannelMark channel={channel} />
            </span>
            <span className="min-w-0">
              <span className="block whitespace-nowrap">{dates ?? 'No dates'}</span>
              <span className="block text-[var(--cc-mute)]">{asking ? 'Not booked yet' : channel}</span>
            </span>
          </span>
          <span className="truncate text-sm text-[var(--cc-mute)] max-xl:hidden">{handler ?? ''}</span>
          <span className="text-right max-xl:col-start-2 max-xl:text-left">{when}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3">
            {title}
            {when}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-[var(--cc-mute)]">
            <ChannelMark channel={channel} />
            <span className="shrink-0 font-semibold">{c.propertyName}</span>
            <span className="truncate">{[dates, asking ? 'not booked' : ''].filter(Boolean).join(', ')}</span>
          </span>
          <span className={cn('mt-1.5 line-clamp-2 text-[15px]', !waiting && 'text-[var(--cc-mute)]')}>{text}</span>
        </span>
      )}
    </button>
  );
}
