'use client';

import { useState } from 'react';
import type { DashboardOverview } from '@/lib/dashboard-api';
import { Empty, formatDay, Panel } from './ui';

export function OccupancyPanel({
  data,
  hasReservations,
  className,
}: {
  data: NonNullable<DashboardOverview['occupancy']>;
  hasReservations: boolean;
  className?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const { homes, nights } = data;

  if (!hasReservations || homes === 0) {
    return (
      <Panel title="Occupancy" className={className}>
        <Empty>
          {homes === 0
            ? 'No listed properties yet. Connect your booking system in Settings to bring them in.'
            : `${homes} properties are connected, but no reservations have synced yet. Occupancy appears after the first sync.`}
        </Empty>
      </Panel>
    );
  }

  const night = active === null ? null : nights[active];
  const note = night
    ? `${formatDay(night.date, { weekday: 'short', month: 'short', day: 'numeric' })}: ${night.booked} of ${homes} booked`
    : `${homes} homes`;

  return (
    <Panel title="Occupancy" note={note} className={className}>
      <dl className="mb-5 mt-4 flex flex-wrap items-end gap-x-9 gap-y-3">
        <div className="flex flex-col-reverse">
          <dt className="mt-1 text-[var(--cc-mute)]">tonight</dt>
          <dd className="text-6xl font-extrabold leading-none tracking-tighter text-[var(--cc-num)]">{data.tonight}%</dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="mt-1 text-[var(--cc-mute)]">next 7 days</dt>
          <dd className="text-3xl font-bold leading-none">{data.next7}%</dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="mt-1 text-[var(--cc-mute)]">next 30 days</dt>
          <dd className="text-3xl font-bold leading-none">{data.next30}%</dd>
        </div>
      </dl>
      <div
        role="img"
        aria-label={`Homes booked each night for 30 nights, out of ${homes}: ${nights.map((n) => n.booked).join(', ')}`}
        className="flex h-44 shrink-0 grow items-end border-b border-[var(--cc-mute)]/40"
        onMouseLeave={() => setActive(null)}
      >
        {nights.map((n, i) => (
          <div
            key={n.date}
            onMouseEnter={() => setActive(i)}
            className="flex h-full flex-1 items-end px-px hover:bg-[var(--cc-sky)]"
          >
            <div
              className="w-full rounded-t"
              style={{
                height: `${(n.booked / homes) * 100}%`,
                background: i === 0 ? 'var(--cc-num)' : i < 7 ? 'var(--cc-teal)' : 'var(--cc-soft)',
              }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-sm text-[var(--cc-mute)]">
        <span>Tonight</span>
        <span>{formatDay(nights[14].date)}</span>
        <span>{formatDay(nights[29].date)}</span>
      </div>
    </Panel>
  );
}
