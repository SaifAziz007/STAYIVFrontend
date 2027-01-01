'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { bankOptions, cash, Choose, Field, label, Loading, monthName, MonthPicker, Page, parseMoney, Problem, shiftMonth, tableBox, textLink, useAction, useData, useRequestKey, useSetup } from '@/components/accounting/bits';
import { PrintArea } from '@/components/accounting/print';
import { Empty, formatDay, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type OwnerRow, type Setup } from '@/lib/accounting-api';
import { saveCsv, toCsv } from '@/lib/csv';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

function PayOwner({ owner, setup, onClose, onDone }: { owner: OwnerRow; setup: Setup; onClose: () => void; onDone: () => void }) {
  const requestKey = useRequestKey();
  const [amount, setAmount] = useState(owner.payable.toFixed(2));
  const [date, setDate] = useState(localToday);
  const [bank, setBank] = useState(setup.banks.find((b) => b.kind === 'owner_funds')?.code ?? '');
  const { busy, run } = useAction();
  const value = parseMoney(amount);
  return (
    <WorkDrawer
      title={`Pay ${owner.name}`}
      subtitle="Send the money at your bank, then record it here. StayIV does not move money."
      onClose={onClose}
      footer={<button type="button" disabled={busy || !value || value <= 0 || !bank || !date} onClick={() => void run(() => accountingApi.payOwner(owner.id, { amount: value!, date, bank, requestKey }), () => { onDone(); onClose(); })} className={primaryButton}>Record the payment</button>}
    >
      <div className="grid gap-5">
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-2xl bg-[var(--cc-sky)] px-5 py-4 tabular-nums">
          <dt>You owe them today</dt><dd className="text-right">{cash(owner.balance)}</dd>
          <dt>Not paid out by booking sites yet</dt><dd className="text-right">{cash(-Math.max(0, owner.waiting))}</dd>
          <dt>Kept back for repairs</dt><dd className="text-right">{cash(-owner.reserve)}</dd>
          <dt className="font-bold">Can be paid now</dt><dd className="text-right font-bold">{cash(owner.payable)}</dd>
        </dl>
        {owner.fee - owner.feeBooked > 0.005 ? <p className="rounded-2xl bg-[var(--cc-sun)] px-5 py-4">Your fee of {cash(owner.fee - owner.feeBooked)} is not booked yet. Book the fees first, or you pay too much.</p> : null}
        <Field id="o-amount" label="Amount" type="money" value={amount} onChange={setAmount} />
        <Field id="o-date" label="Date" type="date" value={date} onChange={setDate} />
        <Choose id="o-bank" label="From account" value={bank} onChange={setBank} options={bankOptions(setup)} empty="Choose" />
      </div>
    </WorkDrawer>
  );
}

function StatementView({ id, month, onBack, onMonth }: { id: string; month: string; onBack: () => void; onMonth: (m: string) => void }) {
  const { data: s, error, reload, setData } = useData(() => accountingApi.statement(id, month), `${id}|${month}`);
  const { busy, run } = useAction();
  const download = () => {
    if (!s) return;
    saveCsv(
      `statement-${s.owner.name.replace(/\W+/g, '-')}-${s.month}.csv`,
      toCsv(['Date', 'Group', 'Home', 'Description', 'Amount'], [
        ['', 'Balance before', '', '', s.opening],
        ...s.groups.flatMap((g) => g.rows.map((r) => [r.date, g.name, r.home, r.description ?? label(r.category), r.amount])),
        ['', 'Balance at the end', '', '', s.closing],
      ]),
    );
  };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className={cn(textLink, 'inline-flex items-center gap-1')}><ArrowLeft className="h-4 w-4" aria-hidden="true" />All owners</button>
        <MonthPicker month={month} onChange={onMonth} />
        <span className="flex-1" />
        <button type="button" disabled={!s} onClick={download} className={quietButton}>Download</button>
        <button type="button" disabled={!s} onClick={() => window.print()} className={quietButton}>Print or save as PDF</button>
        <button type="button" disabled={!s || busy} title="StayIV does not send the email. Send the PDF yourself, then note it here." onClick={() => void run(async () => setData(await accountingApi.markSent(id, month)), 'Noted as sent')} className={primaryButton}>{s?.sentAt ? 'Sent again' : 'Mark as sent'}</button>
      </div>
      {error ? <Problem text={error} retry={() => void reload()} /> : null}
      {!s && !error ? <Loading /> : null}
      {s ? (
        <>
          {s.monthOver && Math.abs(s.feeOpen) > 0.005 ? <p className="mb-4 rounded-2xl bg-[var(--cc-sun)] px-5 py-4">The management fee of this month is not complete: {cash(s.feeOpen)} is not booked. Go back and book the fees before you send this.</p> : null}
          {!s.monthOver ? <p className="mb-4 rounded-2xl bg-[var(--cc-sun)] px-5 py-4">This month is still running, so the statement will change.</p> : null}
          <PrintArea>
            <section aria-label="Owner statement" className="mx-auto max-w-4xl rounded-2xl bg-[var(--cc-card)] p-8">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">{s.owner.name}</h2>
                  {s.owner.company ? <p>{s.owner.company}</p> : null}
                  <p className="text-[var(--cc-mute)]">{s.homes.join(', ') || 'No homes'}</p>
                </div>
                <div className="text-right"><p className="text-xl font-bold">{monthName(s.month)}</p><p className="text-[var(--cc-mute)]">Owner statement</p></div>
              </div>
              <dl className="mt-6 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 rounded-2xl bg-[var(--cc-sky)] px-6 py-5 tabular-nums">
                <dt>Balance before</dt><dd className="text-right">{cash(s.opening)}</dd>
                {s.groups.map((g) => <div key={g.name} className="contents"><dt>{g.name}</dt><dd className="text-right">{cash(g.total)}</dd></div>)}
                <dt className="mt-1 text-lg font-bold">Balance at the end</dt><dd className="mt-1 text-right text-lg font-bold">{cash(s.closing)}</dd>
              </dl>
              <p className="mt-3 text-sm text-[var(--cc-mute)]">Management fee: {s.terms}.{s.reserve ? ` ${cash(s.reserve)} is kept back for repairs.` : ''}</p>
              {s.groups.map((g) => (
                <div key={g.name} className="mt-7">
                  <h3 className="flex justify-between text-lg font-bold"><span>{g.name}</span><span className="tabular-nums">{cash(g.total)}</span></h3>
                  <table className="mt-1 w-full text-left text-sm">
                    <thead className="sr-only"><tr><th>Date</th><th>Home</th><th>What</th><th>Amount</th></tr></thead>
                    <tbody>{g.rows.map((r) => <tr key={r.id} className="border-t border-[var(--cc-line)] align-top"><td className="w-20 whitespace-nowrap py-1.5 pr-3">{formatDay(r.date)}</td><td className="w-28 py-1.5 pr-3">{r.home}</td><td className="py-1.5 pr-3">{r.description ?? label(r.category)}</td><td className="whitespace-nowrap py-1.5 text-right tabular-nums">{cash(r.amount)}</td></tr>)}</tbody>
                  </table>
                </div>
              ))}
              {!s.groups.length ? <Empty>Nothing happened in this month.</Empty> : null}
            </section>
          </PrintArea>
        </>
      ) : null}
    </>
  );
}

function Owners() {
  const router = useRouter();
  const params = useSearchParams();
  const owner = params.get('owner');
  const [fallback] = useState(() => shiftMonth(localToday().slice(0, 7), -1));
  const month = params.get('month') || fallback;
  const [paying, setPaying] = useState<OwnerRow | null>(null);
  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data, error, reload } = useData(() => accountingApi.owners(month), `${month}|${owner ? 'one' : 'all'}`);
  const { busy, run } = useAction();
  usePageHeader({ title: 'Owners', description: 'What you owe each home owner, and their statements' });
  const go = (q: Record<string, string>) => {
    const next = new URLSearchParams({ month, ...(owner ? { owner } : {}), ...q });
    for (const [k, v] of Object.entries(q)) if (!v) next.delete(k);
    router.push(`/accounting/owners?${next}`, { scroll: false });
  };
  const problem = setupError ?? error;
  if (problem) return <Page><Problem text={problem} retry={() => { void reload(); void reloadSetup(); }} /></Page>;
  if (!setup) return <Page><Loading /></Page>;
  if (owner) return <Page><StatementView id={owner} month={month} onBack={() => go({ owner: '' })} onMonth={(m) => go({ month: m })} /></Page>;
  if (!data) return <Page><Loading /></Page>;
  const open = Math.round(data.rows.reduce((a, r) => a + r.fee - r.feeBooked, 0) * 100) / 100;
  const total = (key: 'balance' | 'waiting' | 'payable' | 'fee') => data.rows.reduce((a, r) => a + r[key], 0);
  const heads = ['Owner', 'You owe today', 'Still at booking sites', 'Can be paid now', `Fee ${monthName(month)}`, 'Statement', ''];
  return (
    <Page>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <MonthPicker month={month} onChange={(m) => go({ month: m })} />
        <span className="text-[var(--cc-mute)]">for fees and statements. Balances are of today.</span>
      </div>
      {Math.abs(open) > 0.005 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--cc-sun)] px-5 py-3">
          <span><strong>{cash(open)} in management fees</strong> {data.monthOver ? `of ${monthName(month)} is not booked` : `so far. Fees are booked when ${monthName(month)} is over`}</span>
          {data.monthOver && setup.isAdmin ? <button type="button" disabled={busy} onClick={() => void run(async () => { await accountingApi.bookFees(month); await reload(); }, 'Management fees booked')} className={primaryButton}>Book the fees</button> : null}
        </div>
      ) : null}
      {data.rows.length ? (
        <div className={tableBox}>
          <table className="w-full min-w-[44rem] text-left">
            <thead><tr className="text-sm text-[var(--cc-mute)]">{heads.map((h, i) => <th key={i} scope="col" className={cn('px-2 py-3 xl:px-4 font-semibold first:pl-5', i > 0 && i < 5 && 'text-right')}>{h}</th>)}</tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} data-owner={r.id} className="border-t border-[var(--cc-line)]">
                  <td className="py-3 pl-5 pr-4"><strong>{r.name}</strong><span className="block max-w-72 text-sm text-[var(--cc-mute)]">{plural(r.homes, 'home')}<span className="hidden xl:inline">. {r.terms}</span></span></td>
                  <td className={cn('px-2 py-3 xl:px-4 text-right tabular-nums', r.balance < 0 && 'font-semibold text-[var(--cc-hot)]')}>{cash(r.balance)}</td>
                  <td className="px-2 py-3 xl:px-4 text-right tabular-nums">{r.waiting ? cash(r.waiting) : ''}</td>
                  <td className="px-2 py-3 xl:px-4 text-right font-semibold tabular-nums">{cash(r.payable)}</td>
                  <td className="px-2 py-3 xl:px-4 text-right tabular-nums">{cash(r.fee)}{Math.abs(r.fee - r.feeBooked) > 0.005 ? <span className="block text-sm text-[var(--cc-mute)]">Not booked</span> : null}</td>
                  <td className="whitespace-nowrap px-2 py-3 xl:px-4">{r.sent ? 'Sent' : 'Not sent'}</td>
                  <td className="py-3 pl-2 pr-5 text-right xl:pl-4"><span className="flex flex-col items-end gap-x-5 gap-y-1 xl:flex-row xl:justify-end">
                    <button type="button" onClick={() => go({ owner: r.id })} className={textLink}>Statement</button>
                    {setup.isAdmin && r.payable > 0 ? <button type="button" onClick={() => setPaying(r)} className={textLink}>Pay</button> : null}</span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t-2 border-[var(--cc-line)] font-bold tabular-nums"><td className="py-3 pl-5">Total</td>{(['balance', 'waiting', 'payable', 'fee'] as const).map((k) => <td key={k} className="px-2 py-3 xl:px-4 text-right">{cash(total(k))}</td>)}<td colSpan={2} /></tr></tfoot>
          </table>
        </div>
      ) : <Empty>No owners yet. Add them on the Owners page and give each home its owner.</Empty>}
      {paying ? <PayOwner owner={paying} setup={setup} onClose={() => setPaying(null)} onDone={() => void reload()} /> : null}
    </Page>
  );
}

export default function OwnersMoneyPage() {
  return <Suspense><Owners /></Suspense>;
}
