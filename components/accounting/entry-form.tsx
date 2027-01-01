'use client';

import { useState } from 'react';
import { primaryButton } from '@/components/dashboard/ui';
import { WorkDrawer } from '@/components/teamwork/shared';
import { localToday } from '@/lib/dashboard-api';
import { accountingApi, type EntryKind, type Setup } from '@/lib/accounting-api';
import {
  bankOptions, Choose, COSTS, Field, homeOptions, INCOMES, options, ownerOptions, parseMoney, useAction, useRequestKey, vendorOptions,
} from './bits';

interface KindInfo {
  value: EntryKind;
  label: string;
  hint: string;
  asks: ('category' | 'home' | 'owner' | 'vendor' | 'toBank')[];
  admin?: boolean;
}
export const KINDS: KindInfo[] = [
  { value: 'cost', label: 'A cost that is paid', hint: 'Without a bill. If you have a bill or receipt, add it on the Bills page.', asks: ['category', 'home', 'vendor'] },
  { value: 'income', label: 'Income', hint: 'Money you received that is not a normal payout of a stay.', asks: ['category', 'home'] },
  { value: 'guest_refund', label: 'Refund to a guest', hint: 'Paid back by you, not by the booking site.', asks: ['home'] },
  { value: 'owner_money_in', label: 'Money from an owner', hint: 'For example for a large repair. It is added to what you owe them.', asks: ['owner'] },
  { value: 'own_transfer', label: 'Transfer between own accounts', hint: 'For example moving your fees to the operating account.', asks: ['toBank'] },
  { value: 'tax_payment', label: 'Guest taxes paid', hint: 'Occupancy tax you paid to the tax office.', asks: [] },
  { value: 'own_money_in', label: 'Own money put in', hint: 'Money of yours that goes into the company.', asks: [], admin: true },
  { value: 'own_money_out', label: 'Own money taken out', hint: 'Money you take out of the company for yourself.', asks: [], admin: true },
  { value: 'opening_bank', label: 'Opening balance of a bank account', hint: 'What was in the account on the day you start.', asks: [], admin: true },
  { value: 'opening_owner', label: 'Opening balance of an owner', hint: 'What you owed the owner on the day you start.', asks: ['owner'], admin: true },
];

export interface About {
  category: string;
  homeId: string;
  ownerId: string;
  vendorId: string;
  toBank: string;
}
export const NOTHING: About = { category: '', homeId: '', ownerId: '', vendorId: '', toBank: '' };

/** What an entry is about; used for entries by hand and for bank lines. */
export function AboutFields({ kind, setup, about, onChange, bank }: {
  kind: EntryKind; setup: Setup; about: About; onChange: (x: About) => void; bank: string;
}) {
  const asks = KINDS.find((k) => k.value === kind)?.asks ?? [];
  const set = (patch: Partial<About>) => onChange({ ...about, ...patch });
  const home = setup.homes.find((h) => h.id === about.homeId);
  const owner = setup.owners.find((o) => o.id === home?.ownerId);
  return (
    <>
      {asks.includes('category') ? (
        <Choose id="category" label="What for" value={about.category} onChange={(category) => set({ category })} options={options(kind === 'cost' ? COSTS : INCOMES)} empty="Choose" />
      ) : null}
      {asks.includes('home') ? (
        <Choose
          id="home"
          label="Home"
          value={about.homeId}
          onChange={(homeId) => set({ homeId })}
          options={homeOptions(setup)}
          empty={kind === 'guest_refund' ? 'Choose' : 'None, it is for the company'}
          hint={home ? (owner ? `Goes on the statement of ${owner.name}.` : 'This home has no owner, so it counts as your own.') : undefined}
        />
      ) : null}
      {asks.includes('owner') ? <Choose id="owner" label="Owner" value={about.ownerId} onChange={(ownerId) => set({ ownerId })} options={ownerOptions(setup)} empty="Choose" /> : null}
      {asks.includes('vendor') ? <Choose id="vendor" label="Paid to (optional)" value={about.vendorId} onChange={(vendorId) => set({ vendorId })} options={vendorOptions(setup)} empty="Not named" /> : null}
      {asks.includes('toBank') ? <Choose id="to-bank" label="Other account" value={about.toBank} onChange={(toBank) => set({ toBank })} options={bankOptions(setup).filter((b) => b.value !== bank)} empty="Choose" /> : null}
    </>
  );
}

/** Whether everything the kind needs is filled in. */
export function complete(kind: EntryKind, about: About) {
  const asks = KINDS.find((k) => k.value === kind)?.asks ?? [];
  return (
    (!asks.includes('category') || !!about.category) &&
    (kind !== 'guest_refund' || !!about.homeId) &&
    (!asks.includes('owner') || !!about.ownerId) &&
    (!asks.includes('toBank') || !!about.toBank)
  );
}
export const filled = (about: About) =>
  Object.fromEntries(Object.entries(about).filter(([, v]) => v)) as Partial<About>;

export function EntryForm({ setup, onClose, onSaved }: { setup: Setup; onClose: () => void; onSaved: () => void }) {
  const requestKey = useRequestKey();
  const { busy, run } = useAction();
  const [kind, setKind] = useState<EntryKind>('cost');
  const [date, setDate] = useState(localToday);
  const [amount, setAmount] = useState('');
  const [bank, setBank] = useState('');
  const [about, setAbout] = useState(NOTHING);
  const [description, setDescription] = useState('');
  const info = KINDS.find((k) => k.value === kind)!;
  const value = parseMoney(amount);
  const ready = value !== null && value > 0 && bank && date && complete(kind, about);

  const save = () =>
    run(
      () => accountingApi.addEntry({ kind, date, amount: value!, bank, ...filled(about), description: description.trim() || undefined, requestKey }),
      () => {
        onSaved();
        onClose();
      },
    );
  return (
    <WorkDrawer
      title="Add an entry"
      subtitle="For money that already moved. StayIV itself pays nothing."
      onClose={onClose}
      footer={<button type="button" disabled={busy || !ready} onClick={() => void save()} className={primaryButton}>Add to the books</button>}
    >
      <div className="grid gap-5">
        <Choose
          id="kind"
          label="What happened"
          hint={info.hint}
          value={kind}
          onChange={(k) => {
            setKind(k as EntryKind);
            setAbout(NOTHING);
          }}
          options={KINDS.filter((k) => !k.admin || setup.isAdmin)}
        />
        <div className="grid grid-cols-2 gap-4">
          <Field id="amount" label="Amount" type="money" value={amount} onChange={setAmount} />
          <Field id="date" label="Date" type="date" value={date} onChange={setDate} />
        </div>
        <Choose id="bank" label={kind === 'own_transfer' ? 'From account' : 'Bank account'} value={bank} onChange={setBank} options={bankOptions(setup)} empty="Choose" />
        <AboutFields kind={kind} setup={setup} about={about} onChange={setAbout} bank={bank} />
        <Field id="description" label="Note (optional)" value={description} onChange={setDescription} />
      </div>
    </WorkDrawer>
  );
}
