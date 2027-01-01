'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { EntryDrawer } from '@/components/accounting/entry-drawer';
import { EntryForm } from '@/components/accounting/entry-form';
import {
  cash, COSTS, homeOptions, INCOMES, label, Loading, options, ownerOptions, Page, Problem, site, tableBox, textLink, useAction, useData, useSetup,
} from '@/components/accounting/bits';
import { Empty, formatDay, quietButton } from '@/components/dashboard/ui';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { usePageHeader } from '@/components/layout/page-header-context';
import { accountingApi, type Entry } from '@/lib/accounting-api';
import { saveCsv, toCsv } from '@/lib/csv';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

const PAGE = 50;
const KEYS = ['search', 'type', 'category', 'account', 'homeId', 'ownerId', 'channel', 'from', 'to'];
const TYPES = [
  { value: 'income', label: 'Income' }, { value: 'fee', label: 'Booking site and card fees' }, { value: 'refund', label: 'Refunds' },
  { value: 'expense', label: 'Costs' }, { value: 'payout', label: 'Paid to owners' }, { value: 'tax', label: 'Guest taxes' },
  { value: 'transfer', label: 'Transfers and payouts received' },
];
const CATEGORIES = [...INCOMES, 'channel_commission', 'payment_processing', 'management_fee', ...COSTS, 'refund', 'occupancy_tax', 'site_payout', 'bill_payment'];
const SITES = ['airbnb', 'booking', 'vrbo', 'direct', 'stripe'];

const state = (e: Entry) =>
  e.reversedAt ? 'Cancelled' : e.reversalOfId ? 'Cancels another' : { pending: 'Not received yet', cleared: '', reconciled: 'Matched with bank' }[e.status];

function Transactions() {
  const router = useRouter();
  const params = useSearchParams();
  const text = params.toString();
  const get = (key: string) => params.get(key) ?? '';
  const many = (key: string) => get(key).split(',').filter(Boolean);
  const [count, setCount] = useState({ text, size: PAGE });
  const [adding, setAdding] = useState(false);
  const { busy, run } = useAction();
  const size = count.text === text ? count.size : PAGE;
  const query = Object.fromEntries(KEYS.map((k) => [k, get(k)]).filter(([, v]) => v));

  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data: list, error, reload } = useData(() => accountingApi.transactions({ ...query, limit: size }), JSON.stringify({ ...query, size }));
  const actions = useMemo(
    () => <button type="button" onClick={() => setAdding(true)} className="inline-flex h-10 items-center rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90">Add an entry</button>,
    [],
  );
  usePageHeader({ title: 'Transactions', description: 'Every movement of money, in one book', actions });

  const set = (patch: Record<string, string | string[]>) => {
    const next = new URLSearchParams(text);
    for (const [key, value] of Object.entries(patch)) {
      if (value.length) next.set(key, String(value));
      else next.delete(key);
    }
    router.replace(`/accounting/transactions${next.size ? `?${next}` : ''}`, { scroll: false });
  };
  const account = (code: string | null) => setup?.accounts.find((a) => a.code === code)?.name ?? '';
  const download = () =>
    run(async () => {
      const all = await accountingApi.transactions({ ...query, limit: 5000 });
      saveCsv(
        `transactions-${localToday()}.csv`,
        toCsv(
          ['Date', 'Type', 'Category', 'Description', 'Home', 'Owner', 'Booking site', 'Amount', 'Currency', 'Debit account', 'Credit account', 'State'],
          all.rows.map((e) => [e.date, e.type, label(e.category), e.description, e.propertyName, e.ownerName, site(e.channel), e.amount, e.currency, `${e.debit} ${account(e.debit)}`, `${e.credit} ${account(e.credit)}`, state(e)]),
        ),
      );
      if (all.total > all.rows.length) toast.warning(`The file has the newest ${all.rows.length} of ${all.total} entries. Choose dates to get the rest.`);
    }, undefined, 'The file could not be made.');

  if (setupError) return <Page><Problem text={setupError} retry={() => void reloadSetup()} /></Page>;
  const dateClass = 'h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4';
  return (
    <Page>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={get('search')} onChange={(search) => set({ search })} placeholder="Search description or home" className="w-64" />
        <input type="date" aria-label="From" value={get('from')} onChange={(e) => set({ from: e.target.value })} className={dateClass} />
        <span className="text-[var(--cc-mute)]">to</span>
        <input type="date" aria-label="To" value={get('to')} onChange={(e) => set({ to: e.target.value })} className={dateClass} />
        <Picker label="Kind" multiple choices={TYPES} selected={many('type')} onChange={(type) => set({ type })} />
        <Picker label="Category" multiple choices={options(CATEGORIES)} selected={many('category')} onChange={(category) => set({ category })} />
        {setup ? (
          <>
            <Picker label="Home" multiple choices={homeOptions(setup)} selected={many('homeId')} onChange={(homeId) => set({ homeId })} />
            <Picker label="Owner" multiple choices={ownerOptions(setup)} selected={many('ownerId')} onChange={(ownerId) => set({ ownerId })} />
            <Picker label="Account" choices={setup.accounts.map((a) => ({ value: a.code, label: a.name }))} selected={many('account')} onChange={(a) => set({ account: a })} />
          </>
        ) : null}
        <Picker label="Booking site" multiple choices={SITES.map((s) => ({ value: s, label: site(s) }))} selected={many('channel')} onChange={(channel) => set({ channel })} />
        {Object.keys(query).length ? <button type="button" onClick={() => router.replace('/accounting/transactions', { scroll: false })} className={cn(textLink, 'h-10 px-2')}>Clear</button> : null}
      </div>
      <div className="my-4 flex min-h-6 items-center gap-6">
        <span aria-live="polite" className="text-[var(--cc-mute)]">{list ? `${list.total.toLocaleString('en-US')} ${list.total === 1 ? 'entry' : 'entries'}` : ''}</span>
        <button type="button" disabled={busy || !list?.total} onClick={() => void download()} className={textLink}>Download</button>
      </div>
      {error ? <Problem text={error} retry={() => void reload()} /> : null}
      {!list && !error ? <Loading /> : null}
      {list && !list.rows.length ? <Empty>No entries match.</Empty> : null}
      {list?.rows.length ? (
        <div className={tableBox}>
          <table className="w-full min-w-[44rem] text-left">
            <thead>
              <tr className="text-sm text-[var(--cc-mute)]">
                {['Date', 'What', 'Home or owner', 'Category', 'Amount', ''].map((h, i) => <th key={i} scope="col" className={cn('px-4 py-3 font-semibold first:pl-5', h === 'Amount' && 'text-right')}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.rows.map((e) => (
                <tr key={e.id} data-entry={e.id} onClick={() => set({ open: e.id })} className={cn('cursor-pointer border-t border-[var(--cc-line)] hover:bg-[var(--cc-sky)]', (e.reversedAt || e.reversalOfId) && 'text-[var(--cc-mute)]')}>
                  <td className="whitespace-nowrap py-3 pl-5 pr-4">{formatDay(e.date, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  <td className="px-4 py-3"><button type="button" className="line-clamp-2 max-w-md text-left hover:underline">{e.description ?? label(e.category)}</button></td>
                  <td className="whitespace-nowrap px-4 py-3">{e.propertyName ?? e.ownerName ?? 'Company'}</td>
                  <td className="px-4 py-3">{label(e.category)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{cash(e.amount)}</td>
                  <td className="whitespace-nowrap px-4 py-3 pr-5 text-sm text-[var(--cc-mute)]">{state(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {list && list.rows.length < list.total ? (
        <div className="pt-5 text-center">
          <button type="button" onClick={() => setCount({ text, size: size + PAGE })} className={quietButton}>Show more</button>
        </div>
      ) : null}
      {setup && get('open') ? <EntryDrawer key={get('open')} id={get('open')} setup={setup} onClose={() => set({ open: '' })} onChanged={() => void reload()} /> : null}
      {setup && adding ? <EntryForm setup={setup} onClose={() => setAdding(false)} onSaved={() => { toast.success('Added to the books'); void reload(); }} /> : null}
    </Page>
  );
}

export default function TransactionsPage() {
  return <Suspense><Transactions /></Suspense>;
}
