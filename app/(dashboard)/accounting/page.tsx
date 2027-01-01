'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Empty, Panel, formatDay, plural, primaryButton } from '@/components/dashboard/ui';
import { inputClass } from '@/components/teamwork/shared';
import { cash, Loading, monthName, Page, Problem, textLink, useData, useSetup } from '@/components/accounting/bits';
import { accountingApi, type Overview } from '@/lib/accounting-api';
import { cn } from '@/lib/utils';

const EXAMPLES = ['Which homes lost money last month?', 'What do we owe each owner?', 'Where did our company costs go up?'];

function Line({ name, value, href, note, strong }: { name: string; value: number; href?: string; note?: string; strong?: boolean }) {
  return (
    <li className={cn('flex items-baseline justify-between gap-4 border-t border-[var(--cc-line)] py-3 first:border-t-0', strong && 'font-bold')}>
      <span className="min-w-0">
        {href ? <Link href={href} className="hover:underline">{name}</Link> : name}
        {note ? <span className="block text-sm font-normal text-[var(--cc-mute)]">{note}</span> : null}
      </span>
      <span className="tabular-nums">{cash(value, true)}</span>
    </li>
  );
}

/** Income and costs side by side for each month, with the figures in a table underneath. */
function Months({ rows }: { rows: Overview['months'] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.income, r.costs]));
  const short = (m: string) => formatDay(`${m}-01`, { month: 'short' });
  return (
    <div className="mt-4 overflow-x-auto">
      <div className="mb-3 flex gap-5 text-sm">
        <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[var(--cc-teal)]" />Income</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[var(--cc-bar)]" />Costs</span>
      </div>
      <table className="w-full min-w-[30rem] table-fixed text-right tabular-nums">
        <thead>
          <tr aria-hidden="true">
            <td className="w-16" />
            {rows.map((r) => (
              <td key={r.month} className="h-36 px-1 align-bottom">
                <span className="flex h-36 items-end justify-end gap-0.5">
                  {([['Income', r.income, 'var(--cc-teal)'], ['Costs', r.costs, 'var(--cc-bar)']] as const).map(([name, value, color]) => (
                    <span key={name} title={`${name} ${monthName(r.month)}: ${cash(value, true)}`} className="flex h-full w-6 items-end">
                      <span className="w-full rounded-t" style={{ height: `${Math.max(0, (value / max) * 100)}%`, background: color }} />
                    </span>
                  ))}
                </span>
              </td>
            ))}
          </tr>
          <tr className="border-t border-[var(--cc-line)] text-sm text-[var(--cc-mute)]">
            <th className="w-16"><span className="sr-only">Figure</span></th>
            {rows.map((r) => <th key={r.month} scope="col" className="px-1 py-2 font-semibold">{short(r.month)}</th>)}
          </tr>
        </thead>
        <tbody className="text-sm">
          {([['Income', (r) => r.income], ['Costs', (r) => r.costs], ['Profit', (r) => r.income - r.costs]] as [string, (r: Overview['months'][number]) => number][]).map(([name, of]) => (
            <tr key={name} className={name === 'Profit' ? 'border-t border-[var(--cc-line)] font-bold' : undefined}>
              <th scope="row" className="py-1.5 text-left font-[inherit]">{name}</th>
              {rows.map((r) => <td key={r.month} className={cn('px-1 py-1.5', of(r) < 0 && 'text-[var(--cc-hot)]')}>{cash(of(r), true)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Ask() {
  const router = useRouter();
  const [question, setQuestion] = useState('');
  const ask = (q: string) => router.push(`/ai-assistant?q=${encodeURIComponent(q)}`);
  return (
    <Panel title="Ask about your money">
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) ask(question.trim());
        }}
      >
        <input aria-label="Your question" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask anything about the books" className={inputClass} />
        <button type="submit" disabled={!question.trim()} className={primaryButton}>Ask</button>
      </form>
      <ul className="mt-3 grid gap-1.5">
        {EXAMPLES.map((q) => <li key={q}><button type="button" onClick={() => ask(q)} className={cn(textLink, 'text-left')}>{q}</button></li>)}
      </ul>
      <p className="mt-3 text-sm text-[var(--cc-mute)]">The assistant reads the books. It cannot book, approve or pay.</p>
    </Panel>
  );
}

export default function AccountingPage() {
  const { setup } = useSetup();
  const { data: d, error, reload } = useData(accountingApi.overview, 'overview');
  const actions = useMemo(
    () => <Link href="/accounting/bills?new=1" className="inline-flex h-10 items-center rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90">Add a bill</Link>,
    [],
  );
  usePageHeader({ title: 'Accounting', description: 'Your company’s money and the money you hold for owners', actions });

  if (error) return <Page><Problem text={error} retry={() => void reload()} /></Page>;
  if (!d || !setup) return <Page><Loading /></Page>;
  const m = d.ownerMoney;
  const e = d.estimate;
  return (
    <Page>
      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <Panel title="To sort out">
          {d.alerts.length ? (
            <ul className="mt-3">
              {d.alerts.map((a) => (
                <li key={a.text} className="border-t border-[var(--cc-line)] first:border-t-0">
                  <Link href={a.href} className="group flex items-center gap-3 py-3">
                    {a.level === 'bad' ? <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--cc-hot)]" aria-label="Urgent" /> : <span className="w-5 shrink-0" />}
                    <span className={cn('flex-1 group-hover:underline', a.level === 'bad' && 'font-semibold')}>{a.text}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--cc-mute)]" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>Nothing. The books are up to date.</Empty>}
        </Panel>

        <Panel title="Where the money is">
          <ul className="mt-2">
            {d.banks.map((b) => <Line key={b.id} name={b.name} value={b.balance} href={`/accounting/transactions?account=${b.code}`} note={b.open ? `${plural(b.open, 'bank line')} not matched` : undefined} />)}
            <Line name="Booking sites still owe" value={d.due.total} href="/accounting/bank?show=due" note={plural(d.due.stays, 'finished stay')} />
            <Line name="You owe home owners" value={-d.owedToOwners} href="/accounting/owners" />
            <Line name="Bills to pay" value={-d.bills.total} href="/accounting/bills?show=approved" note={d.bills.count ? plural(d.bills.count, 'bill') : undefined} />
            <Line name="Guest taxes to pay" value={-d.taxes} href="/accounting/reports?report=taxes" />
          </ul>
        </Panel>

        <Panel title="Your company, last six months">
          <Months rows={d.months} />
          {d.openFees.amount > 0 ? (
            <p className="mt-4 rounded-xl bg-[var(--cc-sun)] px-4 py-3">
              {monthName(d.openFees.month)} looks low because {cash(d.openFees.amount, true)} in management fees is not booked yet.{' '}
              <Link href={`/accounting/owners?month=${d.openFees.month}`} className={textLink}>Book the fees</Link>
            </p>
          ) : null}
          <p className="mt-3 text-sm text-[var(--cc-mute)]">Guest money of owner homes belongs to the owners, so only your fees count as income.</p>
        </Panel>

        <Panel title="Is the owners’ money all there?">
          <p className={cn('mt-3 text-lg font-bold', m.missing > 1 ? 'text-[var(--cc-hot)]' : 'text-[var(--cc-good)]')}>
            {m.missing > 1 ? `No, ${cash(m.missing)} is missing` : 'Yes, it is covered'}
          </p>
          <ul className="mt-1">
            <Line name="In the owner funds account" value={m.bank} />
            <Line name="Booking sites still owe" value={m.due} />
            <Line name="Belongs to owners" value={-m.owners} />
            <Line name="Guest taxes" value={-m.taxes} />
            <Line name="Unpaid bills of their homes" value={-m.bills} />
            <Line strong name={m.missing > 1 ? 'Missing' : 'Your fees, not moved to your account yet'} value={m.rest} />
          </ul>
        </Panel>

        <Panel title="Your company in 30 days" note="Estimate">
          <ul className="mt-2">
            <Line name="In your own accounts now" value={e.now} />
            <Line name="Booked fees to move over" value={e.toMove} />
            <Line name={e.feesAreUsual ? 'Management fees of a usual month' : `Management fees of ${monthName(d.openFees.month)}`} value={e.fees} />
            <Line name="Company bills due" value={e.bills} />
            <Line name="Costs of a usual month" value={e.costs} />
            <Line strong name="About" value={e.total} />
          </ul>
          <p className="mt-2 text-sm text-[var(--cc-mute)]">Not a forecast of bookings. Money you take out for yourself is not counted.</p>
        </Panel>

        <div className="grid content-start gap-5">
          <Ask />
          {d.claims.count ? (
            <Panel title="Open claims">
              <p className="mt-3">{plural(d.claims.count, 'claim')} for {cash(d.claims.amount)}. This is not counted as money until it is paid.</p>
              <Link href="/claimed-chats" className={cn(textLink, 'mt-2')}>Show claims</Link>
            </Panel>
          ) : null}
          <p className="px-1 text-sm text-[var(--cc-mute)]">
            {d.lockedThrough ? `Books are closed up to ${formatDay(d.lockedThrough, { month: 'long', day: 'numeric', year: 'numeric' })}. ` : ''}
            <Link href={`/accounting/close?month=${d.nextToClose}`} className={textLink}>Close {monthName(d.nextToClose)}</Link>
          </p>
        </div>
      </div>
    </Page>
  );
}
