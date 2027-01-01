'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Empty, formatDay, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { inputClass, Labelled } from '@/components/teamwork/shared';
import { localToday } from '@/lib/dashboard-api';
import { errorMessage } from '@/lib/ops-api';
import { accountingApi, type Setup } from '@/lib/accounting-api';
import { cn } from '@/lib/utils';

export const textLink = 'font-semibold text-[var(--cc-teal)] hover:underline disabled:opacity-60';
export const tableBox = 'overflow-x-auto rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]';

/** The books are kept in one currency; it is known once the set-up is loaded. */
let currency = 'USD';
export const cash = (n: number, whole = false) =>
  (Math.abs(n) < 0.005 ? 0 : n).toLocaleString('en-US', {
    style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  });

const LABELS: Record<string, string> = {
  accommodation: 'Nightly price', cleaning_fee: 'Cleaning fee from guest', pet_fee: 'Pet fee from guest', addon: 'Extras sold',
  damage_payment: 'Payment for damage', payout_adjustment: 'Payout adjustment', payout_difference: 'Payout difference', other_income: 'Other income',
  channel_commission: 'Booking site fee', payment_processing: 'Card fee', occupancy_tax: 'Guest tax', refund: 'Refund to guest',
  management_fee: 'Management fee', owner_payout: 'Paid to owner', owner_contribution: 'Money from owner', site_payout: 'Payout received',
  bill_payment: 'Bill paid', own_transfer: 'Own transfer', own_money: 'Own money', tax_payment: 'Guest tax paid', opening_balance: 'Opening balance',
  cleaning_cost: 'Cleaning', maintenance: 'Repairs and maintenance', utilities: 'Power, water, internet', supplies: 'Supplies', software: 'Software',
  insurance: 'Insurance', permits: 'Permits', salaries: 'Salaries', office: 'Office', marketing: 'Marketing', travel: 'Travel',
  professional_fees: 'Accountant and lawyer', bank_fees: 'Bank fees', equipment: 'Equipment', other: 'Other',
};
export const label = (key: string) => LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
export const COSTS = [
  'cleaning_cost', 'maintenance', 'supplies', 'utilities', 'software', 'insurance', 'permits', 'salaries', 'office', 'marketing', 'travel',
  'professional_fees', 'bank_fees', 'equipment', 'other',
];
export const INCOMES = ['accommodation', 'cleaning_fee', 'pet_fee', 'addon', 'damage_payment', 'payout_adjustment', 'other_income'];

const SITES: Record<string, string> = { airbnb: 'Airbnb', vrbo: 'Vrbo', booking: 'Booking.com', direct: 'Direct booking', stripe: 'Card payment' };
export const site = (key: string | null) => (key ? (SITES[key] ?? label(key)) : '');
export const monthName = (month: string) => formatDay(`${month}-01`, { month: 'long', year: 'numeric' });
export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
export const lastDay = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

/** "1,250.50" or "$1250.5"; null when it is not an amount with at most two decimals. */
export function parseMoney(text: string): number | null {
  const s = text.replace(/[\s,$€£]/g, '');
  return /^-?\d{1,9}(\.\d{0,2})?$/.test(s) ? Number(s) : null;
}

export function useData<T>(fetcher: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  const latest = useRef(fetcher);
  useEffect(() => {
    latest.current = fetcher;
  });
  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const data = await latest.current();
      if (mine !== turn.current) return;
      setState({ key, data });
      setError(null);
    } catch (e) {
      if (mine === turn.current) setError(errorMessage(e, 'This did not load.'));
    }
  }, [key]);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);
  return { data: state?.data ?? null, fresh: state?.key === key, error, reload: load, setData: (data: T) => setState({ key, data }) };
}

export function useSetup() {
  const { data, error, reload } = useData(async () => {
    const setup = await accountingApi.setup();
    currency = setup.settings.currency;
    return setup;
  }, 'setup');
  return { setup: data, error, reload };
}

/** Runs an action once, and says what went wrong in the server's words. */
/** Owners who want to be asked before this much is spent on their homes. */
export function ownersToAsk(setup: Setup, lines: { homeId: string | null; amount: number }[]) {
  return setup.owners.filter((o) => {
    if (o.approvalLimit === null) return false;
    const mine = lines.reduce((a, l) => (l.homeId && setup.homes.find((h) => h.id === l.homeId)?.ownerId === o.id ? a + l.amount : a), 0);
    return mine > o.approvalLimit;
  });
}
export const askOwners = (over: Setup['owners']) => over.map((o) => `${o.name} wants to be asked above ${cash(o.approvalLimit!, true)}.`).join(' ');

export function useAction() {
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>, done?: string | (() => void), failed = 'It was not saved. Try again.') => {
    setBusy(true);
    try {
      await job();
      if (typeof done === 'string') toast.success(done);
      else done?.();
      return true;
    } catch (e) {
      toast.error(errorMessage(e, failed));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function Page({ children }: { children: ReactNode }) {
  return <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>{children}</div>;
}

export function Problem({ text, retry }: { text: string; retry: () => void }) {
  return (
    <div role="alert" className="mb-4 rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
      <p>{text}</p>
      <button type="button" onClick={retry} className={cn(quietButton, 'mt-3')}>Try again</button>
    </div>
  );
}

export const Loading = () => <Empty>Loading…</Empty>;

/** One row of choices that change what the page shows. */
export function Switch<T extends string>({ value, options, onChange, label: name }: {
  value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-full border px-4',
            value === o.value
              ? 'border-[var(--cc-deep)] bg-[var(--cc-deep)] font-semibold text-white'
              : 'border-[var(--cc-line)] bg-[var(--cc-card)] hover:bg-[var(--cc-sky)]',
          )}
        >
          {o.label}
          {o.count ? <span className="tabular-nums opacity-80">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const now = localToday().slice(0, 7);
  const months = Array.from({ length: 24 }, (_, i) => shiftMonth(now, -i));
  return (
    <select aria-label="Month" value={month} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 font-semibold">
      {(months.includes(month) ? months : [month, ...months]).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
    </select>
  );
}

export function Choose({ id, label: name, hint, value, onChange, options, empty }: {
  id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; empty?: string;
}) {
  return (
    <Labelled id={id} label={name} hint={hint}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {empty !== undefined ? <option value="">{empty}</option> : null}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Labelled>
  );
}
export const options = (keys: string[]) => keys.map((k) => ({ value: k, label: label(k) }));
export const homeOptions = (setup: Setup) => setup.homes.map((h) => ({ value: h.id, label: h.name }));
export const ownerOptions = (setup: Setup) => setup.owners.map((o) => ({ value: o.id, label: o.name }));
export const bankOptions = (setup: Setup) => setup.banks.map((b) => ({ value: b.code, label: b.name }));
export const vendorOptions = (setup: Setup) => setup.vendors.filter((v) => v.active).map((v) => ({ value: v.id, label: v.name }));

export function Field({ id, label: name, hint, value, onChange, type = 'text', placeholder, max }: {
  id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; type?: 'text' | 'date' | 'money' | 'email' | 'tel'; placeholder?: string; max?: number;
}) {
  return (
    <Labelled id={id} label={name} hint={hint}>
      <input
        id={id}
        type={type === 'money' ? 'text' : type}
        inputMode={type === 'money' ? 'decimal' : undefined}
        value={value}
        maxLength={max ?? (type === 'money' ? 16 : 300)}
        placeholder={placeholder ?? (type === 'money' ? '0.00' : undefined)}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </Labelled>
  );
}

/** A step that needs a reason: the button opens one line to write it in. */
export function WithReason({ action, ask, confirm, busy, onConfirm }: {
  action: string; ask: string; confirm: string; busy: boolean; onConfirm: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={quietButton}>{action}</button>;
  return (
    <div className="w-full rounded-xl bg-[var(--cc-sky)] p-4">
      <Field id="reason" label={ask} value={reason} onChange={setReason} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => onConfirm(reason.trim())} className={primaryButton}>{confirm}</button>
        <button type="button" onClick={() => setOpen(false)} className={quietButton}>Back</button>
      </div>
    </div>
  );
}

/** Same key for every click on one open form, so it is booked once. */
export const useRequestKey = () => useState(() => crypto.randomUUID())[0];
