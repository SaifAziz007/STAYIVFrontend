'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { authApi, canViewScreen } from '@/lib/auth';
import {
  dashboardApi,
  type DashboardOverview,
  type DashboardReviews,
  type RangeKey,
  type RankedHome,
} from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';
import { usePageHeader } from '@/components/layout/page-header-context';
import { OccupancyPanel } from '@/components/dashboard/occupancy-panel';
import { DeadlinesPanel } from '@/components/dashboard/deadlines-panel';
import { ChannelsPanel, ProfitPanel, RevenuePanel } from '@/components/dashboard/money-panels';
import { OwnersPanel } from '@/components/dashboard/owners-panel';
import { ForYou } from '@/components/teamwork/for-you';
import { onWorkChange } from '@/lib/teamwork-api';
import { elapsed, Empty, Face, formatDay, Panel, plural, primaryButton, quietButton, rowClass, THEME, usd } from '@/components/dashboard/ui';

const REFRESH_MS = 60_000;
const URGENT_WAIT_MS = 30 * 60_000;
const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
];

function headline(d: DashboardOverview): string {
  const { approvals, answers, tasks } = d.forYou;
  if (approvals.length) return `${plural(approvals.length, 'question needs', 'questions need')} your approval`;
  if (answers.length) return `${plural(answers.length, 'answer')} came back to you`;
  if (d.waiting?.total) return `${plural(d.waiting.total, 'guest is', 'guests are')} waiting for a reply`;
  if (d.tomorrow?.risks.length) return `${plural(d.tomorrow.risks.length, 'arrival')} at risk tomorrow`;
  if (tasks.length) return `${plural(tasks.length, 'task')} on your list`;
  if (!d.hasReservations) return 'Waiting for your first reservations';
  return 'Nothing urgent right now';
}

function HomeRows({ homes }: { homes: RankedHome[] }) {
  return (
    <ul className="mt-2">
      {homes.map((h) => (
        <li key={h.id} className={rowClass}>
          <div className="flex justify-between gap-3">
            <span className="min-w-0 break-words font-semibold">{h.name}</span>
            <strong>{usd(h.income)}</strong>
          </div>
          <div className="text-[var(--cc-mute)]">
            {h.percent}% booked ahead
            {h.rating ? `, rated ${h.rating.toFixed(1)}` : ''}
            {h.openIssues ? `, ${plural(h.openIssues, 'open issue')}` : ''}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const [range, setRange] = useState<RangeKey>('week');
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  const [summary, setSummary] = useState<{ text: string | null; ai: boolean } | null>(null);
  const [reviews, setReviews] = useState<DashboardReviews | 'loading' | 'failed' | 'hidden'>('loading');
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await dashboardApi.overview(range);
      // Ignore a slow answer for a range the user has already switched away from.
      if (request !== latestRequest.current) return;
      setData(next);
      setFailed(false);
      setNow(Date.now());
    } catch {
      if (request === latestRequest.current) setFailed(true);
    }
  }, [range]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    const stop = onWorkChange(refresh);
    return () => {
      stop();
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  useEffect(() => {
    let live = true;
    dashboardApi.summary().then((next) => live && setSummary(next)).catch(() => undefined);
    const reviewsRequest = canViewScreen(authApi.getUser(), 'REVIEWS')
      ? dashboardApi.reviews()
      : Promise.resolve('hidden' as const);
    reviewsRequest
      .then((r) => live && setReviews(r))
      .catch(() => live && setReviews('failed'));
    return () => {
      live = false;
    };
  }, []);

  const actions = useMemo(
    () => (
      <div role="group" aria-label="Date range" className="flex rounded-full border border-gray-200 p-0.5 dark:border-border">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={range === r.key}
            onClick={() => setRange(r.key)}
            className={cn(
              'h-9 rounded-full px-4 text-sm font-semibold',
              range === r.key
                ? 'bg-[#0b4f5c] text-white'
                : 'text-gray-700 hover:bg-gray-100 dark:text-foreground dark:hover:bg-muted',
            )}
          >
            {r.label}
          </button>
        ))}
      </div>
    ),
    [range],
  );
  usePageHeader({ title: 'Command center', actions });

  if (!data) {
    return failed ? (
      <div className={cn(THEME, 'mx-auto max-w-[1400px] text-[var(--cc-ink)]')}>
        <Panel title="The command center did not load">
          <Empty>The server did not answer. Check that it is running, then try again.</Empty>
          <button type="button" onClick={() => void load()} className={`${primaryButton} mt-4 self-start`}>
            Try again
          </button>
        </Panel>
      </div>
    ) : (
      <div aria-busy="true" aria-label="Loading the command center" className="mx-auto grid max-w-[1400px] gap-5">
        {['h-40', 'h-96', 'h-56'].map((h) => (
          <div key={h} className={cn('animate-pulse rounded-2xl bg-gray-100 motion-reduce:animate-none dark:bg-muted', h)} />
        ))}
      </div>
    );
  }

  const { occupancy, waiting, tomorrow, forYou, revenue, profit, channels, owners, properties, activity, teamChat, deadlines, onShift } = data;
  const rangeNote = { today: 'Today', week: 'This week', month: 'This month' }[data.range.key];

  return (
    <div className={cn(THEME, 'mx-auto grid max-w-[1400px] gap-5 pb-10 text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <section aria-label="Daily summary" className="grid gap-x-10 gap-y-6 rounded-2xl bg-[var(--cc-deep)] p-7 text-white xl:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
        <p className="text-[#d3e6e9]">
          {formatDay(data.today, { weekday: 'long', month: 'long', day: 'numeric' })}
          {failed ? '. Not updating right now, showing the last numbers.' : ''}
        </p>
        <h2 className="mt-1 text-3xl font-bold leading-tight tracking-tight">{headline(data)}</h2>
        {summary?.text ? (
          <p className="mt-2 max-w-[68ch] text-[17px] leading-relaxed">
            {summary.text} {summary.ai ? <span className="whitespace-nowrap text-sm text-[#d3e6e9]">Written by AI</span> : null}
          </p>
        ) : !data.hasReservations ? (
          <p className="mt-2 max-w-[68ch] text-[17px] leading-relaxed">
            No reservations have synced from your booking system yet. Start a sync on the{' '}
            <Link href="/chats/all" className="font-semibold underline underline-offset-4">Chats page</Link> to fill in occupancy, guest chats and bookings.
          </p>
        ) : null}
        </div>
        <div title="People who used StayIV in the last 5 minutes" className="xl:max-w-[460px]">
          <p className="font-semibold">{onShift.length ? `On shift now: ${onShift.length}` : 'Nobody is on shift right now'}</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
            {onShift.slice(0, 9).map((p) => (
              <li key={p.id} className="flex min-w-0 items-center gap-2.5">
                <Face name={p.name} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold leading-tight">{p.name.split(' ')[0]}</span>
                  <span className="line-clamp-2 text-sm leading-tight text-[#d3e6e9]" title={p.job}>{p.job}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ForYou data={forYou} now={now} />

      <div className="grid gap-5 xl:grid-cols-5">
        {occupancy ? <OccupancyPanel data={occupancy} hasReservations={data.hasReservations} className="xl:col-span-3" /> : null}
        {waiting ? (
          <Panel
            title={waiting.total ? `${plural(waiting.total, 'guest')} waiting for a reply` : 'Guests waiting for a reply'}
            note={waiting.total > 1 ? 'Longest first' : undefined}
            className="xl:col-span-2"
          >
            {waiting.items.length === 0 ? <Empty>Nobody is waiting.</Empty> : null}
            <ul className="mb-4 mt-3">
              {waiting.items.map((w) => (
                <li key={w.id} className="border-t border-[var(--cc-line)]">
                  <Link href={w.link} className="flex items-center gap-3 py-3 hover:bg-[var(--cc-sky)]">
                    <span className={cn('w-[72px] shrink-0 text-[17px] font-bold', now - new Date(w.since).getTime() >= URGENT_WAIT_MS && 'text-[var(--cc-hot)]')}>
                      {elapsed(w.since, now)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{w.propertyName || (w.type === 'inquiry' ? 'New inquiry' : 'Reservation')}</span>
                      <span className="block truncate text-[var(--cc-mute)]">{w.message || w.guestName || 'Guest'}</span>
                    </span>
                    <span className={cn('max-w-[90px] shrink-0 truncate font-semibold', w.handler ? 'text-[var(--cc-mute)]' : 'text-[var(--cc-hot)]')}>
                      {w.handler?.split(' ')[0] ?? 'Nobody'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap gap-2">
              <Link href="/chats/all?messageStatuses=awaiting_reply&sort=needs_reply" className={primaryButton}>Open chats</Link>
              {waiting.inquiries ? (
                <Link href="/inquiries/follow-ups" className={quietButton}>{plural(waiting.inquiries, 'inquiry', 'inquiries')} also waiting</Link>
              ) : null}
            </div>
          </Panel>
        ) : null}
      </div>

      {revenue || profit || channels ? (
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          {revenue ? <RevenuePanel data={revenue} range={data.range.key} /> : null}
          {profit ? <ProfitPanel data={profit} range={data.range.key} /> : null}
          {channels ? <ChannelsPanel data={channels} range={data.range.key} /> : null}
        </div>
      ) : null}

      {owners ? <OwnersPanel data={owners} now={now} /> : null}

      {tomorrow || deadlines ? (
      <div className="grid gap-5 lg:grid-cols-2">
        {tomorrow ? (
          <Panel title="Tomorrow's risks" note={data.hasReservations ? plural(tomorrow.arrivals, 'arrival') : undefined}>
            {tomorrow.risks.length === 0 ? (
              <Empty>
                {!data.hasReservations
                  ? 'Same-day turnovers and arrivals at homes with open issues show up here.'
                  : tomorrow.arrivals
                    ? 'No same-day turnovers, and no open issues where guests arrive.'
                    : 'No arrivals tomorrow.'}
              </Empty>
            ) : (
              <ul className="mt-3 max-h-80 overflow-y-auto">
                {tomorrow.risks.map((r) => (
                  <li key={r.id} className={rowClass}>
                    <div className="break-words font-semibold">{r.propertyName || 'Unnamed property'}</div>
                    {r.openIssues ? <div className="font-semibold text-[var(--cc-hot)]">{plural(r.openIssues, 'open issue')}</div> : null}
                    {r.sameDayTurnover ? <div className="text-[var(--cc-mute)]">One guest leaves and another arrives</div> : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ) : null}
        {deadlines ? <DeadlinesPanel deadlines={deadlines} today={data.today} onChange={load} /> : null}
      </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {properties ? (
          <Panel title="Best properties" note="Income, last 30 days">
            {!data.hasReservations || properties.best.length === 0 ? (
              <Empty>Your best and worst earning homes appear after the first sync.</Empty>
            ) : (
              <>
                <HomeRows homes={properties.best} />
                <h2 className="mt-5 text-lg font-bold leading-tight">Worst properties</h2>
                <HomeRows homes={properties.worst} />
              </>
            )}
          </Panel>
        ) : null}
        {activity ? (
          <Panel title="What the team is doing" note={rangeNote}>
            {activity.length === 0 ? <Empty>No activity recorded in this period.</Empty> : null}
            <ul className="mt-3 max-h-[600px] overflow-y-auto">
              {activity.map((a) => (
                <li key={a.id} className={`${rowClass} flex gap-3`}>
                  <Face name={a.who} />
                  <div className="min-w-0 flex-1">
                    <div>{a.who ? <><strong>{a.who}</strong> {a.action}</> : a.action}</div>
                    <div className="truncate text-[var(--cc-mute)]">{a.subject}</div>
                  </div>
                  <time dateTime={a.at} className="shrink-0 text-[var(--cc-mute)]">
                    {new Date(a.at).toLocaleString('en-US', new Date(a.at).toDateString() === new Date(now).toDateString() ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' })}
                  </time>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title="Team chat" note={teamChat.unread ? `${teamChat.unread} unread${teamChat.mentions ? `, ${plural(teamChat.mentions, 'mentions', 'mention')} you` : ''}` : undefined}>
            {teamChat.items.length === 0 ? <Empty>You are all caught up.</Empty> : null}
            <ul className="mt-3">
              {teamChat.items.map((c) => (
                <li key={c.id} className="border-t border-[var(--cc-line)]">
                  <Link href={`/team-chat?conversation=${c.id}`} className="flex gap-3 py-3 hover:bg-[var(--cc-sky)]">
                    <Face name={c.from ?? c.name} />
                    <span className="min-w-0 flex-1">
                      <span className={cn('line-clamp-2 break-words', c.mentions && 'font-semibold')}>{c.message || 'Attachment'}</span>
                      <span className="block truncate text-[var(--cc-mute)]">{c.from && c.from !== c.name ? `${c.from}, ${c.name}` : c.name}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          {reviews !== 'hidden' ? <ReviewsPanel reviews={reviews} /> : null}
        </div>
      </div>
    </div>
  );
}

function ReviewsPanel({ reviews }: { reviews: DashboardReviews | 'loading' | 'failed' }) {
  if (reviews === 'loading') {
    return <Panel title="Reviews" className="flex-1"><Empty>Loading reviews. The first load can take a minute.</Empty></Panel>;
  }
  if (reviews === 'failed') {
    return <Panel title="Reviews" className="flex-1"><Empty>Reviews did not load. Reload the page to try again.</Empty></Panel>;
  }
  if (reviews.average === null) {
    return (
      <Panel title="Reviews" className="flex-1">
        <Empty>
          {reviews.failedHomes
            ? 'Your booking system did not return any reviews. Check its connection in Settings.'
            : 'No reviews yet.'}
        </Empty>
      </Panel>
    );
  }
  return (
    <section aria-label="Reviews" className="min-w-0 flex-1 rounded-2xl bg-[var(--cc-card)] p-6">
      <div className="flex items-center gap-4">
        <span className="text-5xl font-extrabold leading-none tracking-tight">{reviews.average.toFixed(1)}</span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">Average rating</h2>
          <div className="text-[var(--cc-mute)]">
            {reviews.count.toLocaleString('en-US')} reviews{reviews.recent ? `, ${reviews.recent} in the last 7 days` : ''}
            {reviews.failedHomes ? `, ${reviews.failedHomes} of ${reviews.homes} homes did not load` : ''}
          </div>
        </div>
      </div>
      <ul className="mt-3">
        {reviews.latest.map((r) => (
          <li key={r.id} className={rowClass}>
            <strong className={cn('break-words', r.rating < 4 && 'text-[var(--cc-hot)]')}>{plural(r.rating, 'star')}, {r.propertyName}</strong>
            <p className="line-clamp-2 break-words text-[var(--cc-mute)]">{r.text || 'No written review'}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
