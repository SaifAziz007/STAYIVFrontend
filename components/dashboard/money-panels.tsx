'use client';

import { useState } from 'react';
import type { DashboardOverview, RangeKey } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';
import { Bars, Empty, formatDay, Panel, plural, usd } from './ui';

const RANGE_LABEL: Record<RangeKey, string> = { today: 'today', week: 'this week', month: 'this month' };
const monthName = (date: string) => formatDay(date, { month: 'long' });

function Change({ change, against }: { change: number | null; against: string }) {
  if (change === null) return <span className="text-[var(--cc-mute)]">nothing to compare with on {against}</span>;
  if (change === 0) return <span className="text-[var(--cc-mute)]">same as {against}</span>;
  return (
    <span className={cn('font-semibold', change > 0 ? 'text-[var(--cc-good)]' : 'text-[var(--cc-hot)]')}>
      {Math.abs(change)}% {change > 0 ? 'up on' : 'down on'} {against}
    </span>
  );
}

export function RevenuePanel({ data, range }: { data: NonNullable<DashboardOverview['revenue']>; range: RangeKey }) {
  const [active, setActive] = useState<number | null>(null);
  const { month, previous } = data;
  const days = Math.max(month.current.length, month.last.length);
  const top = Math.max(month.current.at(-1) ?? 0, month.last.at(-1) ?? 0, 1);
  const x = (i: number) => (i / (days - 1)) * 100;
  const y = (v: number) => 100 - (v / top) * 96;
  const line = (values: number[], from = 0) =>
    values.map((v, i) => `${i ? 'L' : 'M'}${x(i + from).toFixed(2)},${y(v).toFixed(2)}`).join('');
  const now = monthName(month.start);
  const before = monthName(month.lastStart);
  const against =
    range === 'today'
      ? `last ${formatDay(previous.start, { weekday: 'long' })}`
      : range === 'week'
        ? 'the same days last week'
        : `the same days in ${before}`;
  const shown = active ?? month.todayIndex;
  const stroke = { fill: 'none', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const };
  const end = month.current.at(-1) ?? 0;

  return (
    <Panel title={`Revenue ${RANGE_LABEL[range]}`}>
      <p className="mt-3 text-4xl font-extrabold leading-none tracking-tight">{usd(data.amount)}</p>
      <p className="mt-2"><Change change={data.change} against={against} /></p>
      <div
        className="relative mt-5 h-36 border-b border-[var(--cc-mute)]/40"
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setActive(Math.min(days - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (days - 1)))));
        }}
        onMouseLeave={() => setActive(null)}
      >
        <svg
          role="img"
          aria-label={`Running total by day. ${now} has earned ${usd(month.current[month.todayIndex] ?? 0)} so far and has ${usd(end)} booked for the whole month. ${before} ended at ${usd(month.last.at(-1) ?? 0)}.`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <path d={line(month.last)} stroke="var(--cc-bar)" {...stroke} />
          <path d={line(month.current.slice(month.todayIndex), month.todayIndex)} stroke="var(--cc-teal)" strokeDasharray="4 4" {...stroke} />
          <path d={line(month.current.slice(0, month.todayIndex + 1))} stroke="var(--cc-teal)" {...stroke} strokeWidth={3} />
          {active !== null ? <line x1={x(active)} x2={x(active)} y1={0} y2={100} stroke="var(--cc-mute)" strokeWidth={1} vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        {shown < month.current.length ? (
          <span
            aria-hidden="true"
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--cc-teal)] ring-2 ring-[var(--cc-card)]"
            style={{ left: `${x(shown)}%`, top: `${y(month.current[shown])}%` }}
          />
        ) : null}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-sm text-[var(--cc-mute)]">
        <span>{active === null ? '1st' : `Day ${active + 1}`}</span>
        {active === null ? <span>{days}{days === 31 ? 'st' : 'th'}</span> : null}
      </div>
      <ul className="mt-3 grid gap-1">
        <li className="flex items-center gap-2">
          <span className="w-5" style={{ borderTop: `3px ${shown > month.todayIndex || active === null ? 'dashed' : 'solid'} var(--cc-teal)` }} />
          <span>{now}{shown > month.todayIndex || active === null ? ', booked' : ''}</span>
          <strong className="ml-auto">{usd(active === null ? end : (month.current[active] ?? end))}</strong>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5" style={{ borderTop: '3px solid var(--cc-bar)' }} />
          <span>{before}</span>
          <strong className="ml-auto">{usd(active === null ? (month.last.at(-1) ?? 0) : (month.last[active] ?? month.last.at(-1) ?? 0))}</strong>
        </li>
      </ul>
    </Panel>
  );
}

export function ProfitPanel({ data, range }: { data: NonNullable<DashboardOverview['profit']>; range: RangeKey }) {
  return (
    <Panel title={`Profit ${RANGE_LABEL[range]}`} note="Before owner payouts">
      {!data.hasLedger ? (
        <Empty>No income or expenses are in Accounting yet. Profit shows here once they are.</Empty>
      ) : (
        <>
          <p className="mt-3 text-4xl font-extrabold leading-none tracking-tight">{usd(data.profit)}</p>
          <p className="mt-2 text-[var(--cc-mute)]">{usd(data.income)} received, {usd(data.costs)} in expenses</p>
          {data.breakdown.length ? (
            <Bars color="var(--cc-bar)" rows={data.breakdown.map((c) => ({ name: c.name, value: c.amount, label: usd(c.amount) }))} />
          ) : (
            <Empty>No expenses recorded {RANGE_LABEL[range]}.</Empty>
          )}
        </>
      )}
    </Panel>
  );
}

export function ChannelsPanel({ data, range }: { data: NonNullable<DashboardOverview['channels']>; range: RangeKey }) {
  const total = data.reduce((n, c) => n + c.count, 0);
  return (
    <Panel title={total ? `${plural(total, 'new booking')} ${RANGE_LABEL[range]}` : `New bookings ${RANGE_LABEL[range]}`} note="By channel">
      {data.length === 0 ? <Empty>No new bookings {RANGE_LABEL[range]}.</Empty> : null}
      <Bars color="var(--cc-teal)" rows={data.map((c) => ({ name: c.name, value: c.count, label: String(c.count) }))} />
    </Panel>
  );
}
