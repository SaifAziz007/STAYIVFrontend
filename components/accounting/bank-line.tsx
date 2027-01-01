'use client';

import { useState } from 'react';
import { Empty, formatDay, primaryButton } from '@/components/dashboard/ui';
import { inputClass, WorkDrawer } from '@/components/teamwork/shared';
import { accountingApi, type BankLine, type EntryKind, type MatchInput, type Setup, type Suggestion } from '@/lib/accounting-api';
import { cn } from '@/lib/utils';
import { cash, Choose, Field, ownerOptions, Problem, site, Switch, useAction, useData, WithReason } from './bits';
import { AboutFields, complete, filled, KINDS, NOTHING } from './entry-form';

export const toMatch = (s: Suggestion): MatchInput => ({
  kind: s.target.kind,
  ids: s.target.kind === 'bill' ? [s.target.id] : s.target.kind === 'stays' ? s.target.keys : s.target.ids,
  ...(s.difference ? { difference: s.difference } : {}),
});

type Way = 'find' | 'new' | 'skip';

/** Everything a person can do with a bank line when no suggestion is right. */
export function BankLineDrawer({ line, setup, onClose, onDone }: { line: BankLine; setup: Setup; onClose: () => void; onDone: () => void }) {
  const into = line.amount > 0;
  const { data: choices, error, reload } = useData(() => accountingApi.choices(line.id), line.id);
  const { busy, run } = useAction();
  const [way, setWay] = useState<Way>('find');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<{ kind: 'entries' | 'stays' | 'bill'; ids: string[] }>({ kind: 'entries', ids: [] });
  const [kind, setKind] = useState<EntryKind | 'owner_payout' | ''>('');
  const [about, setAbout] = useState(NOTHING);
  const [ownerId, setOwnerId] = useState('');
  const [note, setNote] = useState(line.description);
  const code = setup.banks.find((b) => b.name === line.accountName)?.code ?? '';

  const book = (x: MatchInput) =>
    run(() => accountingApi.match(line.id, x), () => {
      onDone();
      onClose();
    });

  const rows = choices
    ? [
        ...choices.bills.map((b) => ({ kind: 'bill' as const, id: b.id, label: b.label, sub: `Pay by ${formatDay(b.due)}`, amount: -b.left })),
        ...choices.stays.map((s) => ({ kind: 'stays' as const, id: s.key, label: s.label, sub: `${site(s.channel)}, left ${formatDay(s.date)}`, amount: s.amount })),
        ...choices.entries.map((e) => ({ kind: 'entries' as const, id: e.id, label: e.label, sub: `In the books on ${formatDay(e.date)}`, amount: e.amount })),
      ]
    : [];
  const shown = rows.filter((r) => `${r.label} ${r.amount.toFixed(2)}`.toLowerCase().includes(search.trim().toLowerCase()));
  const chosen = rows.filter((r) => r.kind === picked.kind && picked.ids.includes(r.id));
  const total = Math.round(chosen.reduce((a, r) => a + r.amount, 0) * 100) / 100;
  const gap = Math.round((line.amount - total) * 100) / 100;
  const toggle = (r: (typeof rows)[number]) =>
    setPicked((p) => {
      if (r.kind !== p.kind || r.kind === 'bill') return { kind: r.kind, ids: p.kind === r.kind && p.ids[0] === r.id ? [] : [r.id] };
      return { kind: r.kind, ids: p.ids.includes(r.id) ? p.ids.filter((x) => x !== r.id) : [...p.ids, r.id] };
    });
  // A payment may be a part of a bill; a payout may differ, and is then booked with the difference.
  const fits = picked.kind === 'bill' ? Math.abs(line.amount) <= Math.abs(total) + 0.001 : picked.kind === 'stays' || gap === 0;

  const kinds = [
    ...KINDS.filter((k) => !k.value.startsWith('opening') && (setup.isAdmin || !k.admin))
      .filter((k) => (into ? ['income', 'owner_money_in', 'own_money_in', 'own_transfer', 'cost'] : ['cost', 'guest_refund', 'tax_payment', 'own_transfer', 'own_money_out']).includes(k.value))
      .map((k) => ({ value: k.value as string, label: k.value === 'cost' ? (into ? 'Money back from a vendor' : 'A cost') : k.label })),
    ...(!into && setup.isAdmin ? [{ value: 'owner_payout', label: 'Paid to an owner' }] : []),
  ];
  const ready = kind === 'owner_payout' ? !!ownerId : kind !== '' && complete(kind, about);

  return (
    <WorkDrawer title={cash(line.amount)} subtitle={`${line.description} · ${formatDay(line.date, { dateStyle: 'medium' })} · ${line.accountName}`} width="max-w-2xl" onClose={onClose}>
      <div className="grid gap-5">
        <Switch<Way> label="What to do" value={way} onChange={setWay} options={[{ value: 'find', label: 'Find it in the books' }, { value: 'new', label: 'Book something new' }, { value: 'skip', label: 'Leave it out' }]} />
        {way === 'find' ? (
          <>
            {error ? <Problem text={error} retry={() => void reload()} /> : null}
            {!choices && !error ? <Empty>Loading…</Empty> : null}
            {choices ? (
              <>
                <input type="search" aria-label="Search" placeholder="Search name or amount" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
                <ul className="max-h-96 overflow-y-auto rounded-2xl border border-[var(--cc-line)]">
                  {shown.map((r) => {
                    const on = picked.kind === r.kind && picked.ids.includes(r.id);
                    return (
                      <li key={`${r.kind}${r.id}`} className="border-t border-[var(--cc-line)] first:border-t-0">
                        <label className={cn('flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-[var(--cc-sky)]', on && 'bg-[var(--cc-sky)]')}>
                          <input type="checkbox" checked={on} onChange={() => toggle(r)} className="mt-1 h-4 w-4 accent-[#0e7c86]" />
                          <span className="min-w-0 flex-1 break-words">{r.label}<span className="block text-sm text-[var(--cc-mute)]">{r.sub}</span></span>
                          <span className="tabular-nums">{cash(r.amount)}</span>
                        </label>
                      </li>
                    );
                  })}
                  {!shown.length ? <li className="px-4 py-3 text-[var(--cc-mute)]">Nothing open matches.</li> : null}
                </ul>
                {chosen.length ? (
                  <div className={cn('rounded-2xl px-5 py-4', gap ? 'bg-[var(--cc-sun)]' : 'bg-[var(--cc-sky)]')}>
                    <p>Chosen: <strong className="tabular-nums">{cash(total)}</strong>. Bank: <strong className="tabular-nums">{cash(line.amount)}</strong>.</p>
                    {gap ? (
                      <p className="mt-1">
                        {picked.kind === 'bill' ? (fits ? `${cash(Math.abs(gap))} of the bill stays open.` : 'This is more than the bill.')
                          : picked.kind === 'stays' ? `The difference of ${cash(gap)} is booked as “Payout difference” on the home with the largest payout.`
                            : 'The amounts must be equal.'}
                      </p>
                    ) : null}
                    <button type="button" disabled={busy || !fits} onClick={() => void book({ kind: picked.kind, ids: picked.ids, ...(picked.kind === 'stays' && gap ? { difference: gap } : {}) })} className={cn(primaryButton, 'mt-3')}>
                      {gap && picked.kind === 'stays' ? 'Match and book the difference' : 'Match'}
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
        {way === 'new' ? (
          <>
            <Choose id="new-kind" label="What was it" value={kind} onChange={(k) => { setKind(k as EntryKind); setAbout(NOTHING); }} options={kinds} empty="Choose" />
            {kind === 'owner_payout' ? <Choose id="new-owner" label="Owner" value={ownerId} onChange={setOwnerId} options={ownerOptions(setup)} empty="Choose" /> : null}
            {kind && kind !== 'owner_payout' ? <AboutFields kind={kind} setup={setup} about={about} onChange={setAbout} bank={code} /> : null}
            <Field id="new-note" label="Note" value={note} onChange={setNote} />
            <div>
              <button
                type="button"
                disabled={busy || !ready}
                onClick={() => void book(kind === 'owner_payout' ? { kind: 'owner_payout', ownerId, description: note } : { kind: 'new', entryKind: kind as EntryKind, ...filled(about), description: note })}
                className={primaryButton}
              >
                Book and match
              </button>
            </div>
          </>
        ) : null}
        {way === 'skip' ? (
          <div>
            <p className="mb-3">For lines that have nothing to do with the company. They are listed under “Left out” and can be brought back.</p>
            <WithReason action="Leave it out" ask="Why?" confirm="Leave it out" busy={busy} onConfirm={(reason) => void run(() => accountingApi.ignoreLine(line.id, reason), () => { onDone(); onClose(); })} />
          </div>
        ) : null}
      </div>
    </WorkDrawer>
  );
}
