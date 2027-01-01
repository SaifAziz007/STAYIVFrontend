'use client';

import { useRef, useState } from 'react';
import { Loader2, Plus, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type Bill, type BillInput, type Setup } from '@/lib/accounting-api';
import { cn } from '@/lib/utils';
import { askOwners, cash, COSTS, Field, homeOptions, label, ownersToAsk, parseMoney, textLink, useAction, vendorOptions } from './bits';

interface Row {
  key: string;
  category: string;
  description: string;
  amount: string;
  homeId: string;
  sourceKey?: string;
}
export interface BillStart {
  vendorId?: string;
  vendorName?: string;
  issuedOn?: string;
  lines: Omit<Row, 'key'>[];
}
const NEW = '+';
const row = (x: Partial<Row> = {}): Row => ({ key: crypto.randomUUID(), category: '', description: '', amount: '', homeId: '', ...x });

export function BillForm({ setup, bill, start, onClose, onSaved }: {
  setup: Setup; bill?: Bill; start?: BillStart; onClose: () => void; onSaved: (id: string) => void;
}) {
  const known = setup.vendors.find((v) => v.name.toLowerCase() === start?.vendorName?.toLowerCase())?.id;
  const [vendorId, setVendorId] = useState(bill?.vendor.id ?? start?.vendorId ?? known ?? (start?.vendorName ? NEW : ''));
  const [vendorName, setVendorName] = useState(known ? '' : (start?.vendorName ?? ''));
  const [number, setNumber] = useState(bill?.number ?? '');
  const [issuedOn, setIssuedOn] = useState(bill?.issuedOn ?? start?.issuedOn ?? '');
  const [dueOn, setDueOn] = useState(bill?.dueOn ?? '');
  const [notes, setNotes] = useState(bill?.notes ?? '');
  const [ownerAgreed, setOwnerAgreed] = useState(bill?.ownerAgreed ?? false);
  const [rows, setRows] = useState<Row[]>(() =>
    bill
      ? bill.lines.map((l) => row({ category: l.category, description: l.description ?? '', amount: l.amount.toFixed(2), homeId: l.propertyId ?? '', sourceKey: l.sourceKey ?? undefined }))
      : (start?.lines.map((l) => row(l)) ?? [row()]),
  );
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [readByAi, setReadByAi] = useState(false);
  const [unclear, setUnclear] = useState<string[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const { busy, run } = useAction();

  const change = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const amounts = rows.map((r) => parseMoney(r.amount));
  const total = Math.round(amounts.reduce<number>((a, v) => a + (v ?? 0), 0) * 100) / 100;
  const missing = [
    !vendorId || (vendorId === NEW && !vendorName.trim()) ? 'who it is from' : '',
    !issuedOn ? 'the date' : '',
    rows.some((r) => !r.category) ? 'what each line is for' : '',
    amounts.some((a) => !a) ? 'each amount' : '',
  ].filter(Boolean);

  const read = async (picked: File) => {
    setFile(picked);
    setReading(true);
    await run(async () => {
      const r = await accountingApi.readBill(picked);
      setVendorId(r.vendorId ?? (r.vendorName ? NEW : ''));
      setVendorName(r.vendorId ? '' : (r.vendorName ?? ''));
      setNumber(r.number ?? '');
      setIssuedOn(r.issuedOn ?? '');
      setDueOn(r.dueOn ?? '');
      if (r.lines.length) setRows(r.lines.map((l) => row({ category: l.category, description: l.description, amount: l.amount.toFixed(2), homeId: r.homeId ?? '' })));
      setUnclear(r.alreadyPaid ? [...r.unclear, 'It looks paid already. After approving it, record the payment too.'] : r.unclear);
      setReadByAi(true);
    }, undefined, 'The file could not be read. Type the bill in; the file is kept with it.');
    setReading(false);
  };

  const save = () =>
    run(async () => {
      const input: BillInput = {
        ...(vendorId === NEW ? { vendorName: vendorName.trim() } : { vendorId }),
        number: number.trim() || undefined,
        issuedOn,
        dueOn: dueOn || null,
        notes: notes.trim() || undefined,
        ownerAgreed,
        readByAi,
        lines: rows.map((r, i) => ({
          category: r.category,
          amount: amounts[i]!,
          description: r.description.trim() || undefined,
          homeId: r.homeId || undefined,
          sourceKey: r.sourceKey,
        })),
      };
      const saved = await accountingApi.saveBill(bill?.id ?? null, input);
      if (file)
        await accountingApi.attachBill(saved.id, file).catch(() => toast.error('The bill is saved, but its file is not. Add the file again.'));
      toast.success('Bill saved. Approve it to put it in the books.');
      onSaved(saved.id);
    });

  const over = ownersToAsk(setup, rows.map((r, i) => ({ homeId: r.homeId || null, amount: amounts[i] ?? 0 })));
  return (
    <WorkDrawer
      title={bill ? 'Change the bill' : 'Add a bill'}
      subtitle="Saved for a check first. It is in the books once it is approved."
      width="max-w-2xl"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" disabled={busy || missing.length > 0} onClick={() => void save()} className={primaryButton}>Save bill of {cash(total)}</button>
          {missing.length ? <span className="text-sm text-[var(--cc-mute)]">Still needed: {missing.join(', ')}</span> : null}
        </div>
      }
    >
      <div className="grid gap-5">
        <div className="rounded-2xl bg-[var(--cc-sky)] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} onClick={() => picker.current?.click()} className={quietButton}>
              {reading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="mr-2 h-4 w-4" aria-hidden="true" />}
              {reading ? 'Reading…' : file || bill?.fileName ? 'Choose another file' : 'Upload the bill or a photo'}
            </button>
            <span className="min-w-0 break-words">{file?.name ?? bill?.fileName ?? ''}</span>
          </div>
          <p className="mt-2 text-sm text-[var(--cc-mute)]">PDF or picture, up to 8 MB. The AI (OpenAI) reads it and fills in the form; check what it wrote.</p>
          <input
            ref={picker}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            aria-label="Bill or receipt"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void read(picked);
            }}
          />
        </div>
        {unclear.length ? (
          <div role="status" className="rounded-2xl bg-[var(--cc-sun)] px-5 py-4">
            <strong>Please check</strong>
            <ul className="mt-1 list-disc pl-5">{unclear.map((u) => <li key={u}>{u}</li>)}</ul>
          </div>
        ) : null}
        <Labelled id="bill-vendor" label="From">
          <select id="bill-vendor" value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputClass}>
            <option value="">Choose</option>
            <option value={NEW}>Someone new</option>
            {vendorOptions(setup).map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
          </select>
        </Labelled>
        {vendorId === NEW ? <Field id="bill-vendor-name" label="Their name" value={vendorName} onChange={setVendorName} max={140} /> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="bill-number" label="Bill number" value={number} onChange={setNumber} max={80} />
          <Field id="bill-date" label="Date" type="date" value={issuedOn} onChange={setIssuedOn} />
          <Field id="bill-due" label="Pay by" type="date" value={dueOn} onChange={setDueOn} />
        </div>

        <fieldset>
          <legend className="mb-2 font-semibold">Lines <span className="font-normal text-[var(--cc-mute)]">Split it when it is for more than one home</span></legend>
          <div className="grid gap-3">
            {rows.map((r, i) => (
              <div key={r.key} className="grid gap-2 rounded-2xl border border-[var(--cc-line)] p-3 sm:grid-cols-[1fr_1fr_8rem_2rem]">
                <select aria-label={`What line ${i + 1} is for`} value={r.category} onChange={(e) => change(r.key, { category: e.target.value })} className={inputClass}>
                  <option value="">What for</option>
                  {COSTS.map((c) => <option key={c} value={c}>{label(c)}</option>)}
                </select>
                <select aria-label={`Home of line ${i + 1}`} value={r.homeId} onChange={(e) => change(r.key, { homeId: e.target.value })} className={inputClass}>
                  <option value="">The company</option>
                  {homeOptions(setup).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
                </select>
                <input aria-label={`Amount of line ${i + 1}`} inputMode="decimal" placeholder="0.00" value={r.amount} onChange={(e) => change(r.key, { amount: e.target.value })} className={cn(inputClass, 'text-right tabular-nums')} />
                <button type="button" aria-label={`Remove line ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))} className="flex items-center justify-center rounded-lg hover:bg-[var(--cc-sky)] disabled:opacity-30"><X className="h-4 w-4" /></button>
                <input aria-label={`Description of line ${i + 1}`} placeholder="Description (optional)" maxLength={300} value={r.description} onChange={(e) => change(r.key, { description: e.target.value })} className={cn(inputClass, 'sm:col-span-4')} />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setRows((all) => [...all, row({ category: all.at(-1)?.category })])} className={cn(textLink, 'mt-3 inline-flex items-center gap-1')}><Plus className="h-4 w-4" aria-hidden="true" />Add a line</button>
        </fieldset>
        {over.length || ownerAgreed ? (
          <label className="flex items-start gap-3 rounded-2xl bg-[var(--cc-sun)] px-5 py-4">
            <input type="checkbox" checked={ownerAgreed} onChange={(e) => setOwnerAgreed(e.target.checked)} className="mt-1 h-4 w-4 accent-[#0e7c86]" />
            <span><strong>The owner agreed</strong><span className="block">{askOwners(over)}</span></span>
          </label>
        ) : null}
        <Labelled id="bill-notes" label="Note (optional)">
          <textarea id="bill-notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </Labelled>
      </div>
    </WorkDrawer>
  );
}
