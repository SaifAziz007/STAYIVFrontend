'use client';

import Link from 'next/link';
import { Empty, formatDay } from '@/components/dashboard/ui';
import { WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type BookEvent, type Setup } from '@/lib/accounting-api';
import { cash, label, Problem, site, textLink, useAction, useData, WithReason } from './bits';

export function History({ events }: { events: BookEvent[] }) {
  if (!events.length) return null;
  return (
    <section>
      <h3 className="text-lg font-bold">History</h3>
      <ul className="mt-2">
        {events.map((e) => (
          <li key={e.id} className="border-t border-[var(--cc-line)] py-2.5 first:border-t-0">
            <p><strong>{e.userName}</strong> {e.action.charAt(0).toLowerCase() + e.action.slice(1)}</p>
            <p className="break-words text-sm text-[var(--cc-mute)]">{new Date(e.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}. {e.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EntryDrawer({ id, setup, onClose, onChanged }: { id: string; setup: Setup; onClose: () => void; onChanged: () => void }) {
  const { data: e, error, reload } = useData(() => accountingApi.entry(id), id);
  const { busy, run } = useAction();
  const account = (code: string | null) => setup.accounts.find((a) => a.code === code)?.name ?? code ?? 'None';
  const facts: [string, string | null | undefined][] = e
    ? [
        ['Date', formatDay(e.date, { dateStyle: 'long' })],
        ['Home', e.propertyName],
        ['Owner', e.ownerName],
        ['Paid to', e.vendorName],
        ['Booking site', site(e.channel) || null],
        ['Goes to', account(e.debit)],
        ['Comes from', account(e.credit)],
        ['Bank', e.bankLine ? `Matched with “${e.bankLine.description}” on ${formatDay(e.bankLine.date)}` : e.status === 'pending' ? 'Not received yet' : 'Not matched with a bank line'],
        ['Added by', e.createdBy],
      ]
    : [];
  const fixed = e && (e.reversedAt || e.reversalOfId || (e.billId && e.category !== 'bill_payment'));
  return (
    <WorkDrawer title={e ? label(e.category) : 'Entry'} subtitle={e?.description} onClose={onClose}>
      {error ? <Problem text={error} retry={() => void reload()} /> : null}
      {!e && !error ? <Empty>Loading…</Empty> : null}
      {e ? (
        <div className="grid gap-6">
          <p className="text-3xl font-bold tabular-nums">{cash(e.amount)}</p>
          {e.reversedAt ? <p className="rounded-xl bg-[var(--cc-sun)] px-4 py-3">Cancelled{e.cancelledOn ? ` with an opposite entry on ${formatDay(e.cancelledOn)}` : ''}. Both stay in the books and make zero together.</p> : null}
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2.5">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-[var(--cc-mute)]">{k}</dt><dd className="break-words">{v}</dd></div>
            ))}
          </dl>
          {e.billId ? <Link href={`/accounting/bills?open=${e.billId}`} className={textLink}>Open the bill</Link> : null}
          {!fixed ? (
            <div>
              <WithReason
                action="Cancel this entry"
                ask="Why is it wrong?"
                confirm="Cancel the entry"
                busy={busy}
                onConfirm={(reason) => void run(() => accountingApi.cancelEntry(id, reason), () => {
                  void reload();
                  onChanged();
                })}
              />
              <p className="mt-2 text-sm text-[var(--cc-mute)]">Entries are never changed or deleted. Cancelling adds the opposite entry; then add the right one.</p>
            </div>
          ) : null}
          <History events={e.events} />
        </div>
      ) : null}
    </WorkDrawer>
  );
}
