'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { cash, lastDay, Loading, monthName, Page, Problem, shiftMonth, Switch, useData, useSetup } from '@/components/accounting/bits';
import { PrintArea } from '@/components/accounting/print';
import { Empty, formatDay, quietButton } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { accountingApi, type Report } from '@/lib/accounting-api';
import { saveCsv, toCsv } from '@/lib/csv';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

const REPORTS = [
  { value: 'profit', label: 'Profit and loss' }, { value: 'homes', label: 'Homes' }, { value: 'cash', label: 'Cash flow' },
  { value: 'balance', label: 'Balance sheet' }, { value: 'due', label: 'Due from booking sites' }, { value: 'bills', label: 'Bills to pay' },
  { value: 'vendors', label: 'Vendors' }, { value: 'taxes', label: 'Guest taxes' }, { value: 'trial', label: 'Trial balance' },
];
/** These show the state of one day, or of today. */
const ONE_DAY = ['balance', 'trial'];
const TODAY = ['due', 'bills'];

function periods(today: string) {
  const month = today.slice(0, 7);
  const last = shiftMonth(month, -1);
  const year = today.slice(0, 4);
  return [
    { value: 'month', label: 'This month', from: `${month}-01`, to: today },
    { value: 'last', label: 'Last month', from: `${last}-01`, to: lastDay(last) },
    { value: 'half', label: 'Last 6 months', from: `${shiftMonth(month, -6)}-01`, to: lastDay(last) },
    { value: 'twelve', label: 'Last 12 months', from: `${shiftMonth(month, -12)}-01`, to: lastDay(last) },
    { value: 'year', label: 'This year', from: `${year}-01-01`, to: today },
    { value: 'lastYear', label: 'Last year', from: `${+year - 1}-01-01`, to: `${+year - 1}-12-31` },
  ];
}
const column = (c: string) => (/^\d{4}-\d{2}$/.test(c) ? formatDay(`${c}-01`, { month: 'short', year: '2-digit' }) : /^\d{4}-\d{2}-\d{2}$/.test(c) ? formatDay(c, { dateStyle: 'medium' }) : c);

function Table({ report, link }: { report: Report; link: (r: Report['sections'][number]['rows'][number]) => string | null }) {
  const counts = report.columns.map((c) => c === 'Entries');
  const cells = (values: number[]) => values.map((v, i) => <td key={i} className={cn('whitespace-nowrap px-3 py-2 text-right tabular-nums last:pr-5', v < 0 && 'text-[var(--cc-hot)]')}>{counts[i] ? v : v === 0 ? '–' : cash(v, report.columns.length > 7)}</td>);
  return (
    <div className="print-wide overflow-x-auto rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]">
      <table className="w-full text-left">
        <thead><tr className="text-sm text-[var(--cc-mute)]"><th className="py-3 pl-5"><span className="sr-only">Name</span></th>{report.columns.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold last:pr-5">{column(c)}</th>)}</tr></thead>
        {report.sections.map((s, i) => (
          <tbody key={i}>
            {s.name ? <tr className="border-t border-[var(--cc-line)]"><th scope="colgroup" colSpan={report.columns.length + 1} className="pb-1 pl-5 pt-4 text-lg">{s.name}</th></tr> : null}
            {s.rows.map((r, j) => {
              const href = link(r);
              return <tr key={j} className="border-t border-[var(--cc-line)]"><th scope="row" className="py-2 pl-5 pr-3 font-normal">{href ? <Link href={href} className="hover:underline">{r.label}</Link> : r.label}</th>{cells(r.values)}</tr>;
            })}
            {!s.rows.length ? <tr className="border-t border-[var(--cc-line)]"><td colSpan={report.columns.length + 1} className="py-2 pl-5 text-[var(--cc-mute)]">Nothing in this period</td></tr> : null}
            {s.total ? <tr className="border-t border-[var(--cc-line)] font-bold"><th scope="row" className="py-2.5 pl-5">{s.total.label}</th>{cells(s.total.values)}</tr> : null}
          </tbody>
        ))}
        {report.result ? <tfoot><tr className="border-t-2 border-[var(--cc-ink)] text-lg font-bold"><th scope="row" className="py-3 pl-5">{report.result.label}</th>{cells(report.result.values)}</tr></tfoot> : null}
      </table>
    </div>
  );
}

function Reports() {
  const router = useRouter();
  const params = useSearchParams();
  const [today] = useState(localToday);
  const all = periods(today);
  const name = params.get('report') || 'profit';
  const by = params.get('by') || 'home';
  const from = params.get('from') || all[2].from;
  const to = params.get('to') || all[2].to;
  const preset = all.find((p) => p.from === from && p.to === to)?.value ?? '';
  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data: report, fresh, error, reload } = useData(() => accountingApi.report(name, { from, to, ...(name === 'homes' ? { by } : {}) }), [name, from, to, by].join('|'));
  usePageHeader({ title: 'Reports', description: 'For you, your accountant and the bank' });
  const set = (q: Record<string, string>) => router.replace(`/accounting/reports?${new URLSearchParams({ report: name, from, to, ...(name === 'homes' ? { by } : {}), ...q })}`, { scroll: false });
  const span = ONE_DAY.includes(name) ? `At the end of ${formatDay(to, { dateStyle: 'medium' })}` : TODAY.includes(name) ? `On ${formatDay(today, { dateStyle: 'medium' })}` : from.slice(0, 7) === to.slice(0, 7) && to === lastDay(to.slice(0, 7)) && from.endsWith('-01') ? monthName(from.slice(0, 7)) : `${formatDay(from, { dateStyle: 'medium' })} to ${formatDay(to, { dateStyle: 'medium' })}`;
  const download = () => {
    if (!report) return;
    saveCsv(`${name}-${from}-${to}.csv`, toCsv(['Part', 'Name', ...report.columns], [
      ...report.sections.flatMap((s) => [...s.rows.map((r) => [s.name, r.label, ...r.values]), ...(s.total ? [[s.name, s.total.label, ...s.total.values]] : [])]),
      ...(report.result ? [['', report.result.label, ...report.result.values]] : []),
    ]));
  };
  const range = new URLSearchParams(ONE_DAY.includes(name) ? { to } : { from, to });
  const link = (r: { account?: string; homeId?: string }) => (r.account ? `/accounting/transactions?account=${r.account}&${range}` : r.homeId ? `/accounting/transactions?homeId=${r.homeId}&${range}` : null);
  const dateClass = 'h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4';
  const problem = setupError ?? error;
  return (
    <Page>
      <Switch label="Report" value={name} onChange={(report) => set({ report })} options={REPORTS} />
      <div className="my-5 flex flex-wrap items-center gap-2">
        {!TODAY.includes(name) ? (
          <>
            <select aria-label="Period" value={preset} onChange={(e) => { const p = all.find((x) => x.value === e.target.value); if (p) set({ from: p.from, to: p.to }); }} className={cn(dateClass, 'font-semibold')}>
              {preset ? null : <option value="">Own dates</option>}
              {all.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            {!ONE_DAY.includes(name) ? <><input type="date" aria-label="From" value={from} onChange={(e) => e.target.value && set({ from: e.target.value })} className={dateClass} /><span className="text-[var(--cc-mute)]">to</span></> : null}
            <input type="date" aria-label="To" value={to} onChange={(e) => e.target.value && set({ to: e.target.value })} className={dateClass} />
          </>
        ) : null}
        {name === 'homes' ? <Switch label="By" value={by} onChange={(v) => set({ by: v })} options={[{ value: 'home', label: 'By home' }, { value: 'owner', label: 'By owner' }, { value: 'channel', label: 'By booking site' }]} /> : null}
        <span className="flex-1" />
        <button type="button" disabled={!report} onClick={download} className={cn(quietButton, 'h-10')}>Download</button>
        <button type="button" disabled={!report} onClick={() => window.print()} className={cn(quietButton, 'h-10')}>Print or save as PDF</button>
      </div>
      {problem ? <Problem text={problem} retry={() => { void reload(); void reloadSetup(); }} /> : null}
      {!problem && (!report || !setup) ? <Loading /> : null}
      {report && setup && !problem ? (
        <div className={fresh ? undefined : 'opacity-50'}>
          <PrintArea>
            <h2 className="text-xl font-bold">{report.title}</h2>
            <p className="mb-4 mt-1 max-w-3xl text-[var(--cc-mute)]">{span}. {report.note}</p>
            {report.warning ? <p className="mb-4 rounded-2xl bg-[var(--cc-sun)] px-5 py-3">{report.warning}</p> : null}
            {report.sections.some((s) => s.rows.length) ? <Table report={report} link={link} /> : <Empty>Nothing in this period.</Empty>}
          </PrintArea>
        </div>
      ) : null}
    </Page>
  );
}

export default function ReportsPage() {
  return <Suspense><Reports /></Suspense>;
}
