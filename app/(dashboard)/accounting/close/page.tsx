'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Circle } from 'lucide-react';
import { toast } from 'sonner';
import { History } from '@/components/accounting/entry-drawer';
import { cash, Field, Loading, monthName, MonthPicker, Page, parseMoney, Problem, shiftMonth, site, textLink, useAction, useData, useSetup, WithReason } from '@/components/accounting/bits';
import { formatDay, Panel, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { accountingApi, type Checklist, type Setup } from '@/lib/accounting-api';
import { localToday } from '@/lib/dashboard-api';

/** A finished stay whose booking system did not say what was paid out. */
function Stay({ stay, onDone }: { stay: Checklist['stays'][number]; onDone: () => void }) {
  const [total, setTotal] = useState(stay.total?.toFixed(2) ?? '');
  const [payout, setPayout] = useState(stay.payout?.toFixed(2) ?? '');
  const { busy, run } = useAction();
  const t = parseMoney(total);
  const p = parseMoney(payout);
  const save = (a: number, b: number) => run(() => accountingApi.completeStay(stay.id, a, b), () => { toast.success('Saved'); onDone(); });
  return (
    <li className="border-t border-[var(--cc-line)] py-4 first:border-t-0">
      <p><strong>{stay.homeName ?? 'Unknown home'}</strong> {[stay.guestName, stay.code, site(stay.channel), stay.checkOut ? `left ${formatDay(stay.checkOut)}` : ''].filter(Boolean).join(', ')}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="w-40"><Field id={`t-${stay.id}`} label="Guest paid" type="money" value={total} onChange={setTotal} /></div>
        <div className="w-40"><Field id={`p-${stay.id}`} label="Payout to you" type="money" value={payout} onChange={setPayout} /></div>
        <button type="button" disabled={busy || !t || p === null || p < 0 || p > t} onClick={() => void save(t!, p!)} className={primaryButton}>Save{t && p !== null && p <= t ? `, site kept ${cash(t - p)}` : ''}</button>
        <button type="button" disabled={busy} onClick={() => void save(0, 0)} className={quietButton}>No money, like an owner stay</button>
      </div>
    </li>
  );
}

function Settings({ setup, onSaved }: { setup: Setup; onSaved: () => void }) {
  const [limit, setLimit] = useState(setup.settings.approvalLimit.toFixed(2));
  const [startOn, setStartOn] = useState(setup.settings.startOn ?? '');
  const { busy, run } = useAction();
  const value = parseMoney(limit);
  return (
    <Panel title="Settings">
      <div className="mt-4 grid gap-4">
        <Field id="s-limit" label="Bills above this need the admin" type="money" value={limit} onChange={setLimit} />
        <Field id="s-start" label="Book stays that ended from" type="date" value={startOn} onChange={setStartOn} hint="Set this to the day your books start, and add opening balances under Transactions." />
        <p className="text-sm text-[var(--cc-mute)]">Books are kept in {setup.settings.currency}. Fees, limits and reserves of each owner are on the Owners page.</p>
        <div><button type="button" disabled={busy || value === null || value < 0 || !startOn} onClick={() => void run(() => accountingApi.saveSettings({ approvalLimit: value!, startOn }), () => { toast.success('Saved'); onSaved(); })} className={quietButton}>Save</button></div>
      </div>
    </Panel>
  );
}

function Close() {
  const router = useRouter();
  const params = useSearchParams();
  const [fallback] = useState(() => shiftMonth(localToday().slice(0, 7), -1));
  const month = params.get('month') || fallback;
  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data: c, error, reload, setData } = useData(() => accountingApi.checklist(month), month);
  const { data: events, reload: reloadEvents } = useData(accountingApi.events, 'events');
  const { busy, run } = useAction();
  usePageHeader({ title: 'Month close', description: 'Check the month, then lock it so nothing changes afterwards' });
  const refresh = () => {
    void reload();
    void reloadEvents();
  };
  const problem = setupError ?? error;
  if (problem) return <Page><Problem text={problem} retry={() => { refresh(); void reloadSetup(); }} /></Page>;
  if (!setup || !c) return <Page><Loading /></Page>;
  const open = c.items.filter((i) => !i.done).length;
  const show = (next: Checklist) => {
    setData(next);
    void reloadEvents();
  };
  const sync = () =>
    run(async () => {
      const r = await accountingApi.syncStays();
      toast.success(r.booked ? `${plural(r.booked, 'stay')} booked` : 'No new finished stays', { description: r.missing ? `${plural(r.missing, 'stay')} without full amounts` : undefined });
      refresh();
    }, undefined, 'The stays could not be fetched.');
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <MonthPicker month={month} onChange={(m) => router.replace(`/accounting/close?month=${m}`, { scroll: false })} />
        <button type="button" disabled={busy} onClick={() => void sync()} className={textLink}>Fetch finished stays now</button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <div className="grid content-start gap-5">
          <Panel title={c.locked ? `${monthName(month)} is closed` : monthName(month)} note={c.locked ? undefined : `${c.items.length - open} of ${c.items.length} done`}>
            <ul className="mt-3">
              {c.items.map((i) => (
                <li key={i.key} className="flex items-start gap-3 border-t border-[var(--cc-line)] py-3 first:border-t-0">
                  {i.done ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cc-good)]" aria-label="Done" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cc-hot)]" aria-label="Open" />}
                  <span className="flex-1">{i.text}</span>
                  {!i.done && i.href ? <Link href={i.href} className={textLink}>Go there</Link> : null}
                </li>
              ))}
            </ul>
            <div className="mt-5">
              {c.locked ? (
                setup.isAdmin ? <WithReason action={`Open ${monthName(month)} again`} ask="Why? Later months open too." confirm="Open it again" busy={busy} onConfirm={(reason) => void run(async () => show(await accountingApi.unlock(month, reason)))} /> : null
              ) : !c.over ? <p className="text-[var(--cc-mute)]">This month is still running.</p>
                : setup.isAdmin ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => void run(async () => show(await accountingApi.lock(month)), `${monthName(month)} is closed`)} className={open ? quietButton : primaryButton}>{open ? `Close anyway with ${plural(open, 'open point')}` : `Close ${monthName(month)}`}</button>
                    <p className="mt-2 text-sm text-[var(--cc-mute)]">Nothing can be booked in a closed month{c.lockedThrough ? '' : ', or before it'}. Late bills go into the current month.</p>
                  </>
                ) : <p className="text-[var(--cc-mute)]">The admin closes the month.</p>}
            </div>
          </Panel>
          {c.stays.length ? (
            <Panel title="Finished stays without full amounts">
              <p className="mt-2 text-[var(--cc-mute)]">Your booking system did not send these. Copy them from the booking site; StayIV does not guess.</p>
              <ul className="mt-2">{c.stays.map((s) => <Stay key={s.id} stay={s} onDone={refresh} />)}</ul>
            </Panel>
          ) : null}
        </div>
        <div className="grid content-start gap-5">
          {setup.isAdmin ? <Settings setup={setup} onSaved={() => { void reloadSetup(); refresh(); }} /> : null}
          {events?.length ? <section className="max-h-[36rem] overflow-y-auto rounded-2xl bg-[var(--cc-card)] p-6"><History events={events} /></section> : null}
        </div>
      </div>
    </Page>
  );
}

export default function ClosePage() {
  return <Suspense><Close /></Suspense>;
}
