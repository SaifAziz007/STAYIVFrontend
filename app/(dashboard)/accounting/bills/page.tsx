'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BillDrawer, BILL_STATES } from '@/components/accounting/bill-drawer';
import { BillForm, type BillStart } from '@/components/accounting/bill-form';
import { cash, Choose, Field, label, Loading, Page, Problem, Switch, tableBox, textLink, useAction, useData, useSetup } from '@/components/accounting/bits';
import { Empty, formatDay, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { SearchBox } from '@/components/inbox/picker';
import { usePageHeader } from '@/components/layout/page-header-context';
import { WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type Bill, type Vendor, type WorkGroup } from '@/lib/accounting-api';
import { localToday } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

type Show = 'review' | 'approved' | 'work' | 'paid' | 'declined' | 'vendors';
const VENDOR_KINDS = ['cleaning', 'maintenance', 'supplies', 'utilities', 'software', 'other'];
const KIND_NAMES: Record<string, string> = { cleaning: 'Cleaning' };

function BillTable({ bills, onOpen }: { bills: Bill[]; onOpen: (id: string) => void }) {
  const today = localToday();
  return (
    <div className={tableBox}>
      <table className="w-full min-w-[44rem] text-left">
        <thead><tr className="text-sm text-[var(--cc-mute)]">{['From', 'For', 'Dated', 'Pay by', 'Amount', ''].map((h, i) => <th key={i} scope="col" className={cn('px-4 py-3 font-semibold first:pl-5', h === 'Amount' && 'text-right')}>{h}</th>)}</tr></thead>
        <tbody>
          {bills.map((b) => {
            const late = b.status === 'approved' && b.dueOn && b.dueOn < today;
            const homes = [...new Set(b.lines.map((l) => l.homeName ?? 'The company'))];
            const flags = [b.twins.length && b.status !== 'paid' ? 'Duplicate?' : '', late ? 'Overdue' : '', !b.fileName ? 'No receipt' : ''].filter(Boolean);
            return (
              <tr key={b.id} data-bill={b.id} onClick={() => onOpen(b.id)} className="cursor-pointer border-t border-[var(--cc-line)] hover:bg-[var(--cc-sky)]">
                <td className="py-3 pl-5 pr-4"><button type="button" className="text-left font-semibold hover:underline">{b.vendor.name}</button>{b.number ? <span className="block text-sm text-[var(--cc-mute)]">{b.number}</span> : null}</td>
                <td className="px-4 py-3">{[...new Set(b.lines.map((l) => label(l.category)))].join(', ')}<span className="block text-sm text-[var(--cc-mute)]">{homes.length > 3 ? plural(homes.length, 'home') : homes.join(', ')}</span></td>
                <td className="whitespace-nowrap px-4 py-3">{formatDay(b.issuedOn)}</td>
                <td className={cn('whitespace-nowrap px-4 py-3', late && 'font-semibold text-[var(--cc-hot)]')}>{b.dueOn ? formatDay(b.dueOn) : ''}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{cash(b.status === 'approved' ? b.left : b.total)}{b.status === 'approved' && b.paidAmount ? <span className="block text-sm text-[var(--cc-mute)]">of {cash(b.total)}</span> : null}</td>
                <td className={cn('px-4 py-3 pr-5 text-sm', flags[0] && flags[0] !== 'No receipt' ? 'font-semibold text-[var(--cc-hot)]' : 'text-[var(--cc-mute)]')}>{flags.map((f) => <span key={f} className="block whitespace-nowrap">{f}</span>)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Work({ groups, onBill }: { groups: WorkGroup[]; onBill: (start: BillStart) => void }) {
  if (!groups.length) return <Empty>Every finished cleaning and repair with a price is on a bill.</Empty>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {groups.map((g) => (
        <section key={`${g.kind}|${g.vendorName}`} aria-label={g.vendorName ?? 'No name'} className="rounded-2xl bg-[var(--cc-card)] p-6">
          <div className="flex items-start justify-between gap-4">
            <div><h2 className="text-lg font-bold">{g.vendorName ?? 'Nobody named'}</h2><p className="text-[var(--cc-mute)]">{plural(g.lines.length, g.kind === 'cleaning' ? 'cleaning' : 'repair')}</p></div>
            <strong className="text-2xl tabular-nums text-[var(--cc-num)]">{cash(g.total)}</strong>
          </div>
          <details className="mt-3">
            <summary className={cn(textLink, 'cursor-pointer')}>Show them</summary>
            <ul className="mt-2 max-h-72 overflow-y-auto">{g.lines.map((l) => <li key={l.sourceKey} className="flex justify-between gap-4 border-t border-[var(--cc-line)] py-2"><span>{l.homeName ?? 'No home'} <span className="text-[var(--cc-mute)]">{l.description}</span></span><span className="tabular-nums">{cash(l.amount)}</span></li>)}</ul>
          </details>
          <button
            type="button"
            className={cn(primaryButton, 'mt-4')}
            onClick={() => onBill({
              vendorName: g.vendorName ?? undefined,
              issuedOn: localToday(),
              lines: g.lines.map((l) => ({ category: l.category, description: l.description, amount: l.amount.toFixed(2), homeId: l.homeId ?? '', sourceKey: l.sourceKey })),
            })}
          >
            Make one bill
          </button>
        </section>
      ))}
    </div>
  );
}

function VendorForm({ vendor, onClose, onSaved }: { vendor: Vendor | null; onClose: () => void; onSaved: () => void }) {
  const [x, setX] = useState({ name: vendor?.name ?? '', kind: vendor?.kind ?? 'other', email: vendor?.email ?? '', phone: vendor?.phone ?? '', notes: vendor?.notes ?? '', active: vendor?.active ?? true });
  const { busy, run } = useAction();
  const set = (patch: Partial<typeof x>) => setX((v) => ({ ...v, ...patch }));
  return (
    <WorkDrawer title={vendor ? vendor.name : 'Add a vendor'} onClose={onClose} footer={<button type="button" disabled={busy || !x.name.trim()} onClick={() => void run(() => accountingApi.saveVendor(vendor?.id ?? null, x), () => { onSaved(); onClose(); })} className={primaryButton}>Save</button>}>
      <div className="grid gap-5">
        <Field id="v-name" label="Name" value={x.name} onChange={(name) => set({ name })} max={140} />
        <Choose id="v-kind" label="What they do" value={x.kind} onChange={(kind) => set({ kind })} options={VENDOR_KINDS.map((k) => ({ value: k, label: KIND_NAMES[k] ?? label(k) }))} />
        <Field id="v-email" label="Email" type="email" value={x.email} onChange={(email) => set({ email })} max={254} />
        <Field id="v-phone" label="Phone" type="tel" value={x.phone} onChange={(phone) => set({ phone })} max={40} />
        <Field id="v-notes" label="Note" value={x.notes} onChange={(notes) => set({ notes })} />
        {vendor ? <label className="flex items-center gap-3"><input type="checkbox" checked={x.active} onChange={(e) => set({ active: e.target.checked })} className="h-4 w-4 accent-[#0e7c86]" />We still work with them</label> : null}
      </div>
    </WorkDrawer>
  );
}

function Vendors({ onChanged }: { onChanged: () => void }) {
  const { data, error, reload } = useData(accountingApi.vendors, 'vendors');
  const [edit, setEdit] = useState<Vendor | 'new' | null>(null);
  if (error) return <Problem text={error} retry={() => void reload()} />;
  if (!data) return <Loading />;
  return (
    <>
      <button type="button" onClick={() => setEdit('new')} className={cn(quietButton, 'mb-4')}>Add a vendor</button>
      <div className={tableBox}>
        <table className="w-full min-w-[44rem] text-left">
          <thead><tr className="text-sm text-[var(--cc-mute)]">{['Name', 'What they do', 'Contact', 'Spent this year', 'Open'].map((h, i) => <th key={h} scope="col" className={cn('px-4 py-3 font-semibold first:pl-5 last:pr-5', i > 2 && 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>
            {data.map((v) => (
              <tr key={v.id} onClick={() => setEdit(v)} className={cn('cursor-pointer border-t border-[var(--cc-line)] hover:bg-[var(--cc-sky)]', !v.active && 'text-[var(--cc-mute)]')}>
                <td className="py-3 pl-5 pr-4"><button type="button" className="font-semibold hover:underline">{v.name}</button></td>
                <td className="px-4 py-3">{KIND_NAMES[v.kind] ?? label(v.kind)}</td>
                <td className="px-4 py-3">{[v.email, v.phone].filter(Boolean).join(', ')}</td>
                <td className="px-4 py-3 text-right tabular-nums">{cash(v.spentThisYear ?? 0)}</td>
                <td className="py-3 pl-4 pr-5 text-right tabular-nums">{v.open ? cash(v.open) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit ? <VendorForm vendor={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { void reload(); onChanged(); }} /> : null}
    </>
  );
}

function Bills() {
  const router = useRouter();
  const params = useSearchParams();
  const show = (params.get('show') as Show) || 'review';
  const open = params.get('open');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<{ bill?: Bill; start?: BillStart } | null>(null);
  const { setup, error: setupError, reload: reloadSetup } = useSetup();
  const { data: bills, error, reload } = useData(() => accountingApi.bills({ search: search || undefined }), search);
  const { data: work, error: workError, reload: reloadWork } = useData(accountingApi.work, 'work');
  const adding = params.get('new') === '1';
  const go = (q: Record<string, string>) => {
    const next = new URLSearchParams(show === 'review' ? '' : `show=${show}`);
    for (const [k, v] of Object.entries(q)) if (v) next.set(k, v); else next.delete(k);
    router.replace(`/accounting/bills${next.size ? `?${next}` : ''}`, { scroll: false });
  };
  const actions = useMemo(
    () => <button type="button" onClick={() => setForm({})} className="inline-flex h-10 items-center rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90">Add a bill</button>,
    [],
  );
  usePageHeader({ title: 'Bills', description: 'What you owe vendors, cleaners and repair people', actions });
  const refresh = () => {
    void reload();
    void reloadWork();
    void reloadSetup();
  };
  const problem = setupError ?? error ?? workError;
  if (problem) return <Page><Problem text={problem} retry={refresh} /></Page>;
  if (!setup || !bills || !work) return <Page><Loading /></Page>;
  const count = (s: string) => bills.filter((b) => b.status === s).length;
  const shown = bills.filter((b) => b.status === show);
  const sum = shown.reduce((a, b) => a + (show === 'approved' ? b.left : b.total), 0);
  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Switch<Show>
          label="Show"
          value={show}
          onChange={(s) => go({ show: s === 'review' ? '' : s, open: '' })}
          options={[
            { value: 'review', label: BILL_STATES.review, count: count('review') },
            { value: 'approved', label: BILL_STATES.approved, count: count('approved') },
            { value: 'work', label: 'Work not billed', count: work.reduce((n, g) => n + g.lines.length, 0) },
            { value: 'paid', label: BILL_STATES.paid },
            { value: 'declined', label: BILL_STATES.declined },
            { value: 'vendors', label: 'Vendors' },
          ]}
        />
        {show !== 'work' && show !== 'vendors' ? <SearchBox value={search} onChange={setSearch} placeholder="Search vendor or number" className="w-64" /> : null}
      </div>
      {show === 'work' ? <Work groups={work} onBill={(start) => setForm({ start })} /> : null}
      {show === 'vendors' ? <Vendors onChanged={() => void reloadSetup()} /> : null}
      {show !== 'work' && show !== 'vendors' ? (
        shown.length ? (
          <>
            <p className="mb-3 text-[var(--cc-mute)]">{plural(shown.length, 'bill')}, {cash(sum)}</p>
            <BillTable bills={shown} onOpen={(id) => go({ open: id })} />
          </>
        ) : <Empty>{search ? 'No bill matches.' : show === 'review' ? 'No bill waits for a check.' : show === 'approved' ? 'Nothing to pay.' : 'None yet.'}</Empty>
      ) : null}
      {open && !form ? <BillDrawer key={open} id={open} setup={setup} onClose={() => go({ open: '' })} onChanged={refresh} onEdit={(bill) => setForm({ bill })} onOpen={(id) => go({ open: id })} /> : null}
      {form || adding ? (
        <BillForm
          setup={setup}
          {...(form ?? {})}
          onClose={() => { setForm(null); if (adding) go({ new: '' }); }}
          onSaved={(id) => { setForm(null); refresh(); go({ show: '', new: '', open: id }); }}
        />
      ) : null}
    </Page>
  );
}

export default function BillsPage() {
  return <Suspense><Bills /></Suspense>;
}
