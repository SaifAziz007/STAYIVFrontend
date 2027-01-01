'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { BankLineDrawer, toMatch } from '@/components/accounting/bank-line';
import { bankOptions, cash, Choose, Field, Loading, Page, parseMoney, Problem, site, Switch, textLink, useAction, useData, useRequestKey, useSetup } from '@/components/accounting/bits';
import { daysBetween, Empty, formatDay, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type BankAccount, type BankLine, type DueStay, type Setup } from '@/lib/accounting-api';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

type Show = 'open' | 'due' | 'matched' | 'ignored';

function ImportForm({ banks, onClose, onDone }: { banks: BankAccount[]; onClose: () => void; onDone: () => void }) {
  const [id, setId] = useState('');
  const [order, setOrder] = useState('mdy');
  const [file, setFile] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { busy, run } = useAction();
  const save = () =>
    run(async () => {
      const r = await accountingApi.importLines(id, file!, order);
      const rest = [r.known ? `${r.known} were here already` : '', r.unreadable ? `${r.unreadable} had no readable date or amount` : ''].filter(Boolean);
      toast.success(`${plural(r.added, 'new line')}`, { description: rest.join(', ') || undefined });
      onDone();
      onClose();
    }, undefined, 'The statement was not imported.');
  return (
    <WorkDrawer title="Import a bank statement" subtitle="Download it from your bank as CSV or Excel." onClose={onClose} footer={<button type="button" disabled={busy || !id || !file} onClick={() => void save()} className={primaryButton}>Import</button>}>
      <div className="grid gap-5">
        <Choose id="imp-bank" label="Bank account" value={id} onChange={setId} options={banks.map((b) => ({ value: b.id, label: b.name }))} empty="Choose" />
        <div>
          <button type="button" onClick={() => picker.current?.click()} className={quietButton}>{file ? 'Choose another file' : 'Choose the file'}</button>
          {file ? <span className="ml-3 break-words">{file.name}</span> : null}
          <input ref={picker} type="file" accept=".csv,.xlsx,.xls" aria-label="Bank statement" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <Choose id="imp-order" label="How are dates written in the file?" value={order} onChange={setOrder} options={[{ value: 'mdy', label: 'Month first, like 12/31/2026' }, { value: 'dmy', label: 'Day first, like 31/12/2026' }]} hint="Only matters for dates with slashes or dots." />
        <p className="text-sm text-[var(--cc-mute)]">Importing the same days twice is fine. Lines that are here already are skipped.</p>
      </div>
    </WorkDrawer>
  );
}

function StatementForm({ bank, onClose, onDone }: { bank: BankAccount; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(bank.check?.date ?? '');
  const [balance, setBalance] = useState(bank.check ? bank.check.bank.toFixed(2) : '');
  const { busy, run } = useAction();
  const value = parseMoney(balance);
  return (
    <WorkDrawer title={`Compare ${bank.name}`} subtitle="Copy the last balance from the bank statement." onClose={onClose} footer={<button type="button" disabled={busy || value === null || !date} onClick={() => void run(() => accountingApi.setStatement(bank.id, date, value!), () => { onDone(); onClose(); })} className={primaryButton}>Compare</button>}>
      <div className="grid gap-5">
        <Field id="st-date" label="Last day of the statement" type="date" value={date} onChange={setDate} />
        <Field id="st-balance" label="Balance on that day" type="money" value={balance} onChange={setBalance} />
      </div>
    </WorkDrawer>
  );
}

function AddBank({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('operating');
  const { busy, run } = useAction();
  return (
    <WorkDrawer title="Add a bank account" onClose={onClose} footer={<button type="button" disabled={busy || !name.trim()} onClick={() => void run(() => accountingApi.addBank(name.trim(), kind), () => { onDone(); onClose(); })} className={primaryButton}>Add</button>}>
      <div className="grid gap-5">
        <Field id="b-name" label="Name" value={name} onChange={setName} max={80} />
        <Choose id="b-kind" label="What it is for" value={kind} onChange={setKind} options={[{ value: 'operating', label: 'The company’s own money' }, { value: 'owner_funds', label: 'Money of home owners' }, { value: 'card', label: 'Company credit card' }]} />
      </div>
    </WorkDrawer>
  );
}

function AccountCard({ bank, onCompare }: { bank: BankAccount; onCompare: () => void }) {
  const c = bank.check;
  return (
    <section aria-label={bank.name} className="rounded-2xl bg-[var(--cc-card)] p-6">
      <h2 className="text-[var(--cc-mute)]">{bank.name}</h2>
      <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--cc-num)]">{cash(bank.balance)}</p>
      <p className="mt-2">
        {!c ? 'Not compared with a bank statement yet.'
          : Math.abs(c.difference) < 0.005 ? <span className="text-[var(--cc-good)]">Agrees with the statement of {formatDay(c.date, { dateStyle: 'medium' })}.</span>
            : <span className="font-semibold text-[var(--cc-hot)]">{cash(Math.abs(c.difference))} cannot be explained on {formatDay(c.date, { dateStyle: 'medium' })}.</span>}{' '}
        <button type="button" onClick={onCompare} className={textLink}>{c ? 'Compare again' : 'Compare'}</button>
      </p>
      {c ? (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-[var(--cc-mute)]">How it is worked out</summary>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
            <dt>In the books on that day</dt><dd className="text-right">{cash(c.books)}</dd>
            <dt>In the books, not at the bank</dt><dd className="text-right">{cash(-c.notAtBank)}</dd>
            <dt>At the bank, not in the books</dt><dd className="text-right">{cash(c.notInBooks)}</dd>
            <dt>The bank says</dt><dd className="text-right">{cash(c.bank)}</dd>
          </dl>
        </details>
      ) : null}
    </section>
  );
}

function Lines({ status, setup, tick, onChanged }: { status: 'open' | 'matched' | 'ignored'; setup: Setup; tick: number; onChanged: () => void }) {
  const [limit, setLimit] = useState(100);
  const [open, setOpen] = useState<BankLine | null>(null);
  const { data, error, reload } = useData(() => accountingApi.lines({ status, limit }), `${status}|${limit}|${tick}`);
  const { busy, run } = useAction();
  if (error) return <Problem text={error} retry={() => void reload()} />;
  if (!data) return <Loading />;
  if (!data.rows.length) return <Empty>{status === 'open' ? 'Every bank line is matched. Import the next statement when you have it.' : 'None yet.'}</Empty>;
  return (
    <>
      <ul className="overflow-hidden rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]">
        {data.rows.map((l) => {
          const s = l.suggestions[0];
          return (
            <li key={l.id} data-line={l.id} className="grid items-center gap-x-6 gap-y-2 border-t border-[var(--cc-line)] px-5 py-3.5 first:border-t-0 lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,3fr)_auto]">
              <div className="min-w-0">
                <p className="break-words font-semibold">{l.description}</p>
                <p className="text-sm text-[var(--cc-mute)]">{formatDay(l.date)}, {l.accountName}</p>
              </div>
              <p className={cn('text-lg font-bold tabular-nums lg:text-right', l.amount > 0 && 'text-[var(--cc-good)]')}>{l.amount > 0 ? '+' : ''}{cash(l.amount)}</p>
              <div className="min-w-0">
                {status === 'open' ? (
                  s ? (<><p className="line-clamp-2 break-words">{s.label}</p><p className={cn('text-sm', s.sure ? 'text-[var(--cc-mute)]' : 'font-semibold text-[var(--cc-hot)]')}>{s.reason}</p></>) : <p className="text-[var(--cc-mute)]">Nothing in the books fits</p>
                ) : status === 'matched' ? <p className="line-clamp-2 break-words">{l.matchedTo.map((m) => m.label).join('; ')}</p> : <p>{l.note}</p>}
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {status === 'open' ? (
                  <>
                    {s ? <button type="button" disabled={busy} onClick={() => void run(() => accountingApi.match(l.id, toMatch(s)), onChanged)} className={cn(primaryButton, 'h-10 px-4')}>{s.difference ? 'Match with difference' : 'Match'}</button> : null}
                    <button type="button" onClick={() => setOpen(l)} className={cn(quietButton, 'h-10 px-4')}>{s ? 'Other' : 'Sort it out'}</button>
                  </>
                ) : <button type="button" disabled={busy} onClick={() => void run(() => accountingApi.undoLine(l.id), onChanged)} className={cn(quietButton, 'h-10 px-4')}>Undo</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {data.rows.length < data.total ? <div className="pt-5 text-center"><button type="button" onClick={() => setLimit((n) => Math.min(1000, n + 100))} className={quietButton}>Show more</button></div> : null}
      {open ? <BankLineDrawer key={open.id} line={open} setup={setup} onClose={() => setOpen(null)} onDone={onChanged} /> : null}
    </>
  );
}

function Arrived({ stays, setup, onClose, onDone }: { stays: DueStay[]; setup: Setup; onClose: () => void; onDone: () => void }) {
  const requestKey = useRequestKey();
  const expected = Math.round(stays.reduce((a, s) => a + s.amount, 0) * 100) / 100;
  const [amount, setAmount] = useState(expected.toFixed(2));
  const [date, setDate] = useState(localToday);
  const [bank, setBank] = useState(setup.banks.find((b) => b.kind === 'owner_funds')?.code ?? '');
  const { busy, run } = useAction();
  const value = parseMoney(amount);
  const gap = value === null ? 0 : Math.round((value - expected) * 100) / 100;
  return (
    <WorkDrawer
      title="The payout arrived"
      subtitle={plural(stays.length, 'stay')}
      onClose={onClose}
      footer={<button type="button" disabled={busy || !value || value <= 0 || !bank || !date} onClick={() => void run(() => accountingApi.payout({ ids: stays.map((s) => s.key), amount: value!, date, bank, requestKey, ...(gap ? { difference: gap } : {}) }), () => { onDone(); onClose(); })} className={primaryButton}>{gap ? 'Record with the difference' : 'Record it'}</button>}
    >
      <div className="grid gap-5">
        <p className="rounded-2xl bg-[var(--cc-sky)] px-5 py-4">If you import bank statements, you do not need this. The payout is matched there.</p>
        <Field id="p-amount" label="Amount that arrived" type="money" value={amount} onChange={setAmount} hint={gap ? `${cash(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than the ${cash(expected)} in the books. It is booked as “Payout difference”.` : undefined} />
        <Field id="p-date" label="Date" type="date" value={date} onChange={setDate} />
        <Choose id="p-bank" label="Into account" value={bank} onChange={setBank} options={bankOptions(setup)} empty="Choose" />
      </div>
    </WorkDrawer>
  );
}

function Due({ setup, tick, onChanged }: { setup: Setup; tick: number; onChanged: () => void }) {
  const { data, error, reload } = useData(accountingApi.due, `due|${tick}`);
  const [chosen, setChosen] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  if (error) return <Problem text={error} retry={() => void reload()} />;
  if (!data) return <Loading />;
  if (!data.length) return <Empty>No payout is missing.</Empty>;
  const picked = data.filter((d) => chosen.includes(d.key));
  const today = localToday();
  return (
    <>
      <div className="mb-3 flex min-h-11 flex-wrap items-center gap-4">
        {picked.length ? <button type="button" onClick={() => setOpen(true)} className={primaryButton}>{cash(picked.reduce((a, s) => a + s.amount, 0))} arrived</button> : <p className="text-[var(--cc-mute)]">{plural(data.length, 'stay')}, {cash(data.reduce((a, s) => a + s.amount, 0))}. Oldest first.</p>}
      </div>
      <ul className="overflow-hidden rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]">
        {data.map((d) => {
          const days = daysBetween(d.date, today);
          return (
            <li key={d.key} className="border-t border-[var(--cc-line)] first:border-t-0">
              <label className="flex cursor-pointer items-center gap-4 px-5 py-3 hover:bg-[var(--cc-sky)]">
                <input type="checkbox" checked={chosen.includes(d.key)} onChange={() => setChosen((all) => (all.includes(d.key) ? all.filter((k) => k !== d.key) : [...all, d.key]))} className="h-4 w-4 accent-[#0e7c86]" />
                <span className="min-w-0 flex-1 break-words">{d.label}<span className="block text-sm text-[var(--cc-mute)]">{site(d.channel)}</span></span>
                <span className={cn('whitespace-nowrap text-sm', days > 21 ? 'font-semibold text-[var(--cc-hot)]' : 'text-[var(--cc-mute)]')}>{days < 1 ? 'Left today' : `Left ${plural(days, 'day')} ago`}</span>
                <span className="w-28 text-right tabular-nums">{cash(d.amount)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {open ? <Arrived stays={picked} setup={setup} onClose={() => setOpen(false)} onDone={() => { setChosen([]); onChanged(); }} /> : null}
    </>
  );
}

function Bank() {
  const router = useRouter();
  const show = (useSearchParams().get('show') as Show) || 'open';
  const [tick, setTick] = useState(0);
  const [drawer, setDrawer] = useState<'import' | 'bank' | BankAccount | null>(null);
  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data: banks, error, reload } = useData(accountingApi.banks, 'banks');
  const { busy, run } = useAction();
  const actions = useMemo(
    () => <button type="button" onClick={() => setDrawer('import')} className="inline-flex h-10 items-center rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90">Import a statement</button>,
    [],
  );
  usePageHeader({ title: 'Bank', description: 'Check that the books agree with the bank', actions });
  const refresh = () => {
    setTick((n) => n + 1);
    void reload();
  };
  const problem = setupError ?? error;
  if (problem) return <Page><Problem text={problem} retry={() => { void reload(); void reloadSetup(); }} /></Page>;
  if (!setup || !banks) return <Page><Loading /></Page>;
  const open = banks.reduce((n, b) => n + b.open, 0);
  const sure = () =>
    run(async () => {
      const r = await accountingApi.matchSure();
      if (r.matched) toast.success(`${plural(r.matched, 'line')} matched`, { description: open > r.matched ? 'The rest needs your eyes.' : undefined });
      else toast.info('No line is certain. Please look at them one by one.');
      refresh();
    });
  return (
    <Page>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {banks.map((b) => <AccountCard key={b.id} bank={b} onCompare={() => setDrawer(b)} />)}
      </div>
      {setup.isAdmin ? <button type="button" onClick={() => setDrawer('bank')} className={cn(textLink, 'mt-3')}>Add a bank account</button> : null}
      <div className="mb-4 mt-7 flex flex-wrap items-center justify-between gap-3">
        <Switch<Show>
          label="Show"
          value={show}
          onChange={(s) => router.replace(`/accounting/bank${s === 'open' ? '' : `?show=${s}`}`, { scroll: false })}
          options={[{ value: 'open', label: 'To match', count: open }, { value: 'due', label: 'Payouts still to come' }, { value: 'matched', label: 'Matched' }, { value: 'ignored', label: 'Left out' }]}
        />
        {show === 'open' && open ? <button type="button" disabled={busy} title="Only exact amounts that can be nothing else" onClick={() => void sure()} className={primaryButton}>Match all certain ones</button> : null}
      </div>
      {show === 'due' ? <Due setup={setup} tick={tick} onChanged={refresh} /> : <Lines key={show} status={show} setup={setup} tick={tick} onChanged={refresh} />}
      {drawer === 'import' ? <ImportForm banks={banks} onClose={() => setDrawer(null)} onDone={refresh} /> : null}
      {drawer === 'bank' ? <AddBank onClose={() => setDrawer(null)} onDone={() => { refresh(); void reloadSetup(); }} /> : null}
      {drawer && typeof drawer === 'object' ? <StatementForm bank={drawer} onClose={() => setDrawer(null)} onDone={refresh} /> : null}
    </Page>
  );
}

export default function BankPage() {
  return <Suspense><Bank /></Suspense>;
}
