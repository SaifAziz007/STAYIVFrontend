import { Sparkles, Wrench } from 'lucide-react';
import { daysBetween, formatDay, plural } from '@/components/dashboard/ui';
import type { CalendarHome, CalendarNight, CalendarStay } from '@/lib/calendar-api';
import { cn } from '@/lib/utils';

/** Three hues that stay apart for colour-blind readers, plus grey. Each bar also carries a letter. */
export const CHANNEL_COLORS = cn(
  '[--ch-airbnb:#f47230] [--ch-booking:#257de0] [--ch-vrbo:#00b894] [--ch-other:#6b7d83]',
  'dark:[--ch-airbnb:#e76624] dark:[--ch-booking:#338ced] dark:[--ch-vrbo:#00a888] dark:[--ch-other:#82959b]',
);
const CHANNELS: Record<string, { letter: string; color: string }> = {
  Airbnb: { letter: 'A', color: 'var(--ch-airbnb)' },
  'Booking.com': { letter: 'B', color: 'var(--ch-booking)' },
  Vrbo: { letter: 'V', color: 'var(--ch-vrbo)' },
  Direct: { letter: 'D', color: 'var(--ch-other)' },
};
const OTHER = { letter: 'O', color: 'var(--ch-other)' };

export function ChannelMark({ channel }: { channel: string }) {
  const { letter, color } = CHANNELS[channel] ?? OTHER;
  return (
    <span
      aria-hidden="true"
      className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded text-[11px] font-bold text-[#0b0b0b]"
      style={{ background: color }}
    >
      {letter}
    </span>
  );
}

export const BLOCKED_FILL =
  'bg-[repeating-linear-gradient(135deg,var(--cc-line)_0_4px,transparent_4px_9px)]';

/** Guests arrive in the afternoon and leave in the morning, so bars start and end inside a day. */
const ARRIVES = 0.42;
const LEAVES = 0.32;
/** In the month view a day is too narrow to fit both the end of a bar and a price. */
const LEAVES_MONTH = 0.1;
const LANE = 34;

export function nightPrice(night: CalendarNight): string | null {
  if (night.price === null) return null;
  return night.price.toLocaleString('en-US', {
    style: 'currency',
    currency: night.currency ?? 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  });
}

/** Double bookings are drawn under each other instead of on top of each other. */
function lanesOf(stays: CalendarStay[]): { stay: CalendarStay; lane: number }[] {
  const ends: string[] = [];
  return [...stays]
    .sort((a, b) => a.arrival.localeCompare(b.arrival))
    .map((stay) => {
      let lane = ends.findIndex((end) => end <= stay.arrival);
      if (lane < 0) lane = ends.length;
      ends[lane] = stay.departure;
      return { stay, lane };
    });
}

export function HomeRow({
  home,
  start,
  days,
  today,
  columns,
  onStay,
  onHome,
}: {
  home: CalendarHome;
  start: string;
  days: number;
  today: string;
  columns: string;
  onStay: (stay: CalendarStay) => void;
  onHome: () => void;
}) {
  const lanes = lanesOf(home.stays);
  const laneCount = Math.max(1, ...lanes.map((l) => l.lane + 1));
  const arrivals = new Set(home.stays.map((s) => s.arrival));
  const departures = new Set(home.stays.map((s) => s.departure));
  return (
    <div role="row" className="grid border-b border-[var(--cc-line)]" style={{ gridTemplateColumns: columns }}>
      <div role="rowheader" className="sticky left-0 z-20 border-r border-[var(--cc-line)] bg-[var(--cc-card)]">
        <button
          type="button"
          onClick={onHome}
          title={home.title ?? undefined}
          className="flex h-full w-full items-center justify-between gap-2 px-3 text-left hover:bg-[var(--cc-sky)]"
        >
          <span className="min-w-0 truncate font-semibold">{home.name}</span>
          {home.issues.length ? (
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--cc-hot)]">
              <Wrench aria-hidden="true" className="h-3.5 w-3.5" />
              {home.issues.length}
              <span className="sr-only"> open issues</span>
            </span>
          ) : null}
        </button>
      </div>
      <div className="relative col-start-2 -col-end-1 grid" style={{ gridTemplateColumns: 'subgrid', height: laneCount * LANE + 24 }}>
        {home.nights.map((night) => {
          const cleaning = home.cleanings.find((c) => c.date === night.date);
          const turnover = arrivals.has(night.date) && departures.has(night.date);
          const price = night.state === 'free' ? nightPrice(night) : null;
          const done = cleaning && ['submitted', 'approved'].includes(cleaning.status);
          return (
            <div
              key={night.date}
              role="cell"
              title={night.reason ?? undefined}
              className={cn(
                'relative flex min-w-0 flex-col items-end justify-between overflow-hidden border-l border-[var(--cc-line)] px-1 pb-0.5 pt-2',
                turnover && 'bg-[var(--cc-sun)]',
                night.date === today && !turnover && 'bg-[var(--cc-sky)]',
                night.state === 'blocked' && BLOCKED_FILL,
              )}
            >
              <span className="text-[13px] text-[var(--cc-mute)]">
                {price}
                {night.state === 'blocked' ? <span className="sr-only">{night.reason ?? 'Blocked'}</span> : null}
                {night.state === 'unknown' && night.date >= today ? <span title="Blocked nights were not read">?</span> : null}
              </span>
              {cleaning ? (
                <span
                  title={`Cleaning${cleaning.cleaner ? ` by ${cleaning.cleaner}` : ''}: ${cleaning.status.replace('_', ' ')}`}
                  className={cn('self-start', done ? 'text-[var(--cc-good)]' : cleaning.status === 'flagged' ? 'text-[var(--cc-hot)]' : 'text-[var(--cc-mute)]')}
                >
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  <span className="sr-only">Cleaning {cleaning.status.replace('_', ' ')}</span>
                </span>
              ) : null}
            </div>
          );
        })}
        {lanes.map(({ stay, lane }) => {
          const from = daysBetween(start, stay.arrival) + ARRIVES;
          const to = daysBetween(start, stay.departure) + (days > 14 ? LEAVES_MONTH : LEAVES);
          const left = Math.max(0, from);
          const right = Math.min(days, to);
          if (right <= left) return null;
          const nights = daysBetween(stay.arrival, stay.departure);
          const { color } = CHANNELS[stay.channel] ?? OTHER;
          const label = `${stay.guestName ?? 'Guest'}, ${stay.channel}, ${formatDay(stay.arrival)} to ${formatDay(stay.departure)}, ${plural(nights, 'night')}${stay.clash ? ', double booked' : ''}`;
          return (
            <button
              key={stay.id}
              type="button"
              data-stay={stay.id}
              title={label}
              aria-label={`${home.name}: ${label}`}
              onClick={() => onStay(stay)}
              className={cn(
                'absolute flex items-center gap-1.5 overflow-hidden border-2 px-1 text-left text-sm font-semibold text-[var(--cc-ink)] hover:brightness-95 dark:hover:brightness-125',
                from >= 0 && 'rounded-l-lg',
                to <= days && 'rounded-r-lg',
              )}
              style={{
                top: 6 + lane * LANE,
                height: LANE - 6,
                left: `${(left / days) * 100}%`,
                width: `${((right - left) / days) * 100}%`,
                background: `color-mix(in srgb, ${color} 24%, var(--cc-card))`,
                borderColor: stay.clash ? 'var(--cc-hot)' : 'transparent',
              }}
            >
              <ChannelMark channel={stay.channel} />
              <span className="truncate">{stay.guestName ?? 'Guest'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
