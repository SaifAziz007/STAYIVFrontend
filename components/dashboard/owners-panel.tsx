'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { DashboardOverview, OwnerRow } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';
import { elapsed, Empty, Panel, plural, quietButton, usd } from './ui';

const SHOWN = 6;

function heading(d: NonNullable<DashboardOverview['owners']>): string {
  const us = d.waitingForUs ? `${plural(d.waitingForUs, 'owner message is', 'owner messages are')} waiting for you` : '';
  const them = d.waitingForThem ? `${plural(d.waitingForThem, 'approval is', 'approvals are')} waiting for owners` : '';
  return [us, them].filter(Boolean).join(', ') || 'Owners';
}

function Waiting({ row, now }: { row: OwnerRow; now: number }) {
  if (!row.reply && !row.approval) return <span className="text-[var(--cc-mute)]">Nothing</span>;
  return (
    <>
      {row.reply ? (
        <div>
          <span className="font-semibold text-[var(--cc-hot)]">Your reply, {elapsed(row.reply.since, now)}</span>
          <div className="text-sm text-[var(--cc-mute)]">{row.reply.title}</div>
        </div>
      ) : null}
      {row.approval ? (
        <div>
          <span className="font-semibold">Their OK{row.approval.amount != null ? `, ${usd(row.approval.amount)}` : ''}</span>
          <div className="text-sm text-[var(--cc-mute)]">{row.approval.title}</div>
        </div>
      ) : null}
    </>
  );
}

export function OwnersPanel({ data, now }: { data: NonNullable<DashboardOverview['owners']>; now: number }) {
  const [all, setAll] = useState(false);
  const rows = all ? data.rows : data.rows.slice(0, SHOWN);
  const head = 'pb-2 pr-4 text-left text-sm font-normal text-[var(--cc-mute)]';
  const cell = 'border-t border-[var(--cc-line)] py-3 pr-4 align-middle';

  return (
    <Panel title={heading(data)} note={data.rows.length ? `${plural(data.rows.length, 'owner')}, most urgent first` : undefined}>
      {data.rows.length === 0 ? (
        <Empty>No owners yet. Add them on the Owners page and link their properties.</Empty>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr>
                <th className={head}>Owner</th>
                <th className={head}>Properties</th>
                <th className={head}>Booked, next 30 days</th>
                <th className={head}>Income, last 30 days</th>
                <th className={head}>vs 30 days before</th>
                <th className={head}>Waiting for</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className={`${cell} font-semibold`}>{o.name}</td>
                  <td className={cell} title={o.homes.join(', ')}>
                    {o.homes[0] ?? <span className="text-[var(--cc-mute)]">None linked</span>}
                    {o.homes.length > 1 ? <span className="text-[var(--cc-mute)]"> +{o.homes.length - 1}</span> : null}
                  </td>
                  <td className={cell}>
                    <div className="flex items-center gap-3">
                      <div className="h-2.5 w-28 overflow-hidden rounded-r bg-[var(--cc-sky)]">
                        <div className="h-full rounded-r bg-[var(--cc-teal)]" style={{ width: `${o.percent}%` }} />
                      </div>
                      {o.percent}%
                    </div>
                  </td>
                  <td className={`${cell} font-semibold`}>{usd(o.income)}</td>
                  <td className={cn(cell, 'font-semibold', o.change === null ? 'text-[var(--cc-mute)]' : o.change < 0 ? 'text-[var(--cc-hot)]' : 'text-[var(--cc-good)]')}>
                    {o.change === null ? 'New' : `${o.change > 0 ? '+' : ''}${o.change}%`}
                  </td>
                  <td className={cell}><Waiting row={o} now={now} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/owners/activity" className={quietButton}>Open owner activity</Link>
        {data.rows.length > SHOWN ? (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={quietButton}>
            {all ? 'Show fewer' : `Show all ${data.rows.length} owners`}
          </button>
        ) : null}
      </div>
    </Panel>
  );
}
