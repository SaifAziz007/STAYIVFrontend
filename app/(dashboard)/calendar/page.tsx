'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Wrench } from 'lucide-react';
import { BLOCKED_FILL, CHANNEL_COLORS, ChannelMark, HomeRow } from '@/components/calendar/home-row';
import { HomeDrawer, StayDrawer } from '@/components/calendar/drawers';
import { elapsed, Empty, formatDay, plural, quietButton, THEME } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { inputClass } from '@/components/teamwork/shared';
import { addDays, getCalendar, type CalendarData } from '@/lib/calendar-api';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

const REFRESH_MS = 60_000;
/** While blocked nights and prices are coming in, look more often. */
const SYNCING_MS = 8_000;
const VIEWS = [14, 30] as const;

/** One line about what the page does not know, or null when everything was read. */
function gapNote(data: CalendarData): string | null {
  if (data.syncing) return 'Reading blocked nights and prices from your booking system now.';
  const never = data.homes.filter((h) => !h.calendar.readAt);
  const unsupported = never.filter((h) => !h.calendar.supported).length;
  const unread = never.length - unsupported;
  const old = data.homes.filter((h) => h.calendar.readAt && h.calendar.failed).length;
  const parts = [
    unread && `Blocked nights and prices could not be read for ${plural(unread, 'home')}. Check that the connection in Settings has calendar access.`,
    unsupported && `Blocked nights and prices are not available yet for ${plural(unsupported, 'home')} from this booking system.`,
    old && `${plural(old, 'home')} could not be refreshed, so blocked nights there may be out of date.`,
  ].filter(Boolean);
  if (never.length) parts.push('A question mark means: check your booking system before you promise that night.');
  return parts.length ? parts.join(' ') : null;
}

export default function CalendarPage() {
  const [start, setStart] = useState(() => localToday());
  const [days, setDays] = useState<(typeof VIEWS)[number]>(14);
  const [data, setData] = useState<CalendarData | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<{ home: string; stay?: string } | null>(null);
  const latestRequest = useRef(0);
  const syncing = data?.syncing ?? false;

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await getCalendar(start, days);
      // Ignore a slow answer for dates the user has already left.
      if (request !== latestRequest.current) return;
      setData(next);
      setFailed(false);
      setNow(Date.now());
    } catch {
      if (request === latestRequest.current) setFailed(true);
    }
  }, [start, days]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const first = setTimeout(refresh, 0);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(first);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  useEffect(() => {
    const timer = setInterval(
      () => {
        if (document.visibilityState === 'visible') void load();
      },
      syncing ? SYNCING_MS : REFRESH_MS,
    );
    return () => clearInterval(timer);
  }, [load, syncing]);

  const actions = useMemo(
    () => (
      <div role="group" aria-label="Days shown" className="flex rounded-full border border-gray-200 p-0.5 dark:border-border">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={days === v}
            onClick={() => setDays(v)}
            className={cn(
              'h-9 rounded-full px-4 text-sm font-semibold',
              days === v ? 'bg-[#0b4f5c] text-white' : 'text-gray-700 hover:bg-gray-100 dark:text-foreground dark:hover:bg-muted',
            )}
          >
            {v} days
          </button>
        ))}
      </div>
    ),
    [days],
  );
  usePageHeader({ title: 'Calendar', actions });

  const today = localToday();
  const homes = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (data?.homes ?? []).filter((h) => !words || `${h.name} ${h.title ?? ''} ${h.address ?? ''}`.toLowerCase().includes(words));
  }, [data, search]);

  // The rows belong to the dates the server answered for, not the ones just clicked.
  const shown = data ? { start: data.start, days: data.days } : null;
  const columns = shown ? `minmax(112px, 150px) repeat(${shown.days}, minmax(${shown.days > 14 ? 42 : 66}px, 1fr))` : '';
  const openHome = data?.homes.find((h) => h.id === open?.home);
  const openStay = openHome?.stays.find((s) => s.id === open?.stay);
  const channels = [...new Set((data?.homes ?? []).flatMap((h) => h.stays.map((s) => s.channel)))].sort();
  const note = data ? gapNote(data) : null;
  const readAt = data?.homes.reduce<string | null>((oldest, h) => (h.calendar.readAt && (!oldest || h.calendar.readAt < oldest) ? h.calendar.readAt : oldest), null);

  return (
    <div className={cn(THEME, CHANNEL_COLORS, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Earlier" onClick={() => setStart((s) => addDays(s, -7))} className={cn(quietButton, 'w-11 px-0')}>
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => setStart(localToday())} className={quietButton}>
            Today
          </button>
          <button type="button" aria-label="Later" onClick={() => setStart((s) => addDays(s, 7))} className={cn(quietButton, 'w-11 px-0')}>
            <ChevronRight aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <h2 className="text-lg font-bold" aria-live="polite">
          {formatDay(start)} to {formatDay(addDays(start, days - 1), { month: 'short', day: 'numeric', year: 'numeric' })}
        </h2>
        <input
          type="search"
          aria-label="Find a home"
          placeholder="Find a home"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(inputClass, 'w-full sm:ml-auto sm:w-56')}
        />
      </div>

      {failed ? (
        <p role="alert" className="mb-4 rounded-xl bg-[var(--cc-rose)] p-3">
          The calendar could not be loaded. {data ? 'What you see may be out of date.' : ''} It tries again every minute.
        </p>
      ) : null}
      {note ? (
        <p role="status" className="mb-4 rounded-xl bg-[var(--cc-sun)] p-3">
          {note}
        </p>
      ) : null}

      {!data || !shown ? (
        failed ? null : <div aria-label="Loading the calendar" className="h-96 animate-pulse rounded-2xl bg-[var(--cc-line)]" />
      ) : data.homes.length === 0 ? (
        <Empty>No listed properties yet. Connect your booking system in Settings to bring them in.</Empty>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--cc-mute)]">
            {channels.map((c) => (
              <span key={c} className="flex items-center gap-1.5">
                <ChannelMark channel={c} /> {c}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className={cn('h-4 w-6 rounded border border-[var(--cc-line)]', BLOCKED_FILL)} /> Blocked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-4 w-6 rounded border border-[var(--cc-line)] bg-[var(--cc-sun)]" /> Same-day turnover
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" /> Cleaning
            </span>
            <span className="flex items-center gap-1.5">
              <Wrench aria-hidden="true" className="h-3.5 w-3.5" /> Open issues
            </span>
          </div>

          <div
            role="table"
            aria-label="Bookings by home and day"
            className="max-h-[calc(100vh-16rem)] min-h-80 overflow-auto rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]"
          >
            <div className="min-w-max">
              <div role="row" className="sticky top-0 z-30 grid border-b border-[var(--cc-line)] bg-[var(--cc-card)]" style={{ gridTemplateColumns: columns }}>
                <div role="columnheader" className="sticky left-0 z-10 flex items-end border-r border-[var(--cc-line)] bg-[var(--cc-card)] px-3 py-2 text-sm text-[var(--cc-mute)]">
                  {plural(homes.length, 'home')}
                </div>
                {Array.from({ length: shown.days }, (_, i) => {
                  const date = addDays(shown.start, i);
                  const weekday = formatDay(date, { weekday: 'short' });
                  const free = homes.filter((h) => h.nights[i]?.state === 'free').length;
                  return (
                    <div
                      key={date}
                      role="columnheader"
                      aria-current={date === today ? 'date' : undefined}
                      className={cn('border-l border-[var(--cc-line)] py-2 text-center', date === today && 'bg-[var(--cc-sky)]')}
                    >
                      <div className={cn('text-xs text-[var(--cc-mute)]', /^S/.test(weekday) && 'font-bold text-[var(--cc-ink)]')}>{weekday}</div>
                      <div className="font-bold">{i === 0 || date.endsWith('-01') ? formatDay(date) : Number(date.slice(8))}</div>
                      <div className="text-xs text-[var(--cc-mute)]">{date < today ? '\u00a0' : `${free} free`}</div>
                    </div>
                  );
                })}
              </div>
              {homes.map((home) => (
                <HomeRow
                  key={home.id}
                  home={home}
                  start={shown.start}
                  days={shown.days}
                  today={today}
                  columns={columns}
                  onHome={() => setOpen({ home: home.id })}
                  onStay={(stay) => setOpen({ home: home.id, stay: stay.id })}
                />
              ))}
              {homes.length === 0 ? <p className="p-6 text-[var(--cc-mute)]">No home matches “{search}”.</p> : null}
            </div>
          </div>
          <p className="mt-3 text-sm text-[var(--cc-mute)]">
            View only. Change bookings, blocks and prices in your booking system.
            {readAt ? ` Blocked nights and prices were read ${elapsed(readAt, now)} ago.` : ''}
          </p>
        </>
      )}

      {openHome && openStay ? (
        <StayDrawer home={openHome} stay={openStay} onClose={() => setOpen(null)} />
      ) : openHome && !open?.stay ? (
        <HomeDrawer home={openHome} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}
