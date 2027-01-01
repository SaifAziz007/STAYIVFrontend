'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Empty, formatDay, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { WorkDrawer } from '@/components/teamwork/shared';
import { localToday } from '@/lib/dashboard-api';
import { errorMessage } from '@/lib/ops-api';
import { accountingApi, type BillDetail, type Setup } from '@/lib/accounting-api';
import { askOwners, bankOptions, cash, Choose, Field, label, ownersToAsk, parseMoney, Problem, textLink, useAction, useData, useRequestKey, WithReason } from './bits';
import { History } from './entry-drawer';

export const BILL_STATES = { review: 'To check', approved: 'To pay', paid: 'Paid', declined: 'Declined' };

function Pay({ bill, setup, onPaid }: { bill: BillDetail; setup: Setup; onPaid: (b: BillDetail) => void }) {
  const requestKey = useRequestKey();
  const { busy, run } = useAction();
  const [amount, setAmount] = useState(bill.left.toFixed(2));
  const [date, setDate] = useState(localToday);
  const [bank, setBank] = useState('');
  const value = parseMoney(amount);
  return (
    <section className="rounded-2xl bg-[var(--cc-sky)] p-5">
      <h3 className="text-lg font-bold">Paid it already?</h3>
      <p className="mt-1 text-sm text-[var(--cc-mute)]">Pay at your bank, then record it here. Or wait: the bank line will find this bill by itself.</p>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <Field id="pay-amount" label="Amount" type="money" value={amount} onChange={setAmount} />
        <Field id="pay-date" label="Date" type="date" value={date} onChange={setDate} />
        <div className="col-span-2"><Choose id="pay-bank" label="From account" value={bank} onChange={setBank} options={bankOptions(setup)} empty="Choose" /></div>
      </div>
      <button
        type="button"
        disabled={busy || !value || value <= 0 || !bank || !date}
        onClick={() => void run(async () => onPaid(await accountingApi.payBill(bill.id, { date, amount: value!, bank, requestKey })), 'Payment recorded')}
        className={`${primaryButton} mt-4`}
      >
        Record the payment
      </button>
    </section>
  );
}

export function BillDrawer({ id, setup, onClose, onChanged, onEdit, onOpen }: {
  id: string; setup: Setup; onClose: () => void; onChanged: () => void; onEdit: (b: BillDetail) => void; onOpen: (id: string) => void;
}) {
  const { data: b, error, reload, setData } = useData(() => accountingApi.bill(id), id);
  const { busy, run } = useAction();
  const update = (next: BillDetail) => {
    setData(next);
    onChanged();
  };
  const over = b?.status === 'review' && !b.ownerAgreed ? ownersToAsk(setup, b.lines.map((l) => ({ homeId: l.propertyId, amount: l.amount }))) : [];
  const showFile = async () => {
    // Opened before the request, or the browser takes it for a pop-up.
    const tab = window.open('', '_blank');
    try {
      const url = URL.createObjectURL(await accountingApi.billFile(id));
      if (tab) tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      toast.error(errorMessage(e, 'The file did not open.'));
    }
  };
  return (
    <WorkDrawer
      title={b?.vendor.name ?? 'Bill'}
      subtitle={b ? [BILL_STATES[b.status], b.number].filter(Boolean).join(' · ') : undefined}
      width="max-w-2xl"
      onClose={onClose}
      footer={
        b?.status === 'review' ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void run(async () => update(await accountingApi.approveBill(id)), 'Approved and in the books')} className={primaryButton}>Approve</button>
            <button type="button" onClick={() => onEdit(b)} className={quietButton}>Change</button>
          </div>
        ) : undefined
      }
    >
      {error ? <Problem text={error} retry={() => void reload()} /> : null}
      {!b && !error ? <Empty>Loading…</Empty> : null}
      {b ? (
        <div className="grid gap-6">
          <div>
            <p className="text-3xl font-bold tabular-nums">{cash(b.total)}</p>
            <p className="mt-1 text-[var(--cc-mute)]">
              Dated {formatDay(b.issuedOn, { dateStyle: 'medium' })}{b.dueOn ? `, pay by ${formatDay(b.dueOn, { dateStyle: 'medium' })}` : ''}
              {b.paidAmount && b.left ? `. ${cash(b.left)} still open` : ''}
            </p>
          </div>
          {b.twins.length && b.status !== 'paid' ? (
            <div className="rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
              <strong>This may be the same bill twice</strong>
              <ul>{b.twins.map((t) => <li key={t.id}><button type="button" onClick={() => onOpen(t.id)} className={textLink}>{t.number ?? 'No number'}, {formatDay(t.issuedOn)}, {cash(t.total)}</button></li>)}</ul>
            </div>
          ) : null}
          {over.length ? (
            <div className="rounded-2xl bg-[var(--cc-sun)] px-5 py-4">
              <strong>Ask the owner first</strong>
              <p>{askOwners(over)} Then press Change and tick “The owner agreed”.</p>
            </div>
          ) : null}
          <table className="w-full">
            <tbody>
              {b.lines.map((l, i) => (
                <tr key={l.id ?? i} className="border-t border-[var(--cc-line)] align-top first:border-t-0">
                  <td className="py-2.5 pr-4"><strong className="font-semibold">{label(l.category)}</strong>{l.description ? <span className="block text-sm text-[var(--cc-mute)]">{l.description}</span> : null}</td>
                  <td className="py-2.5 pr-4">{l.homeName ?? 'The company'}</td>
                  <td className="py-2.5 text-right tabular-nums">{cash(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {b.notes ? <p className="whitespace-pre-wrap break-words">{b.notes}</p> : null}
          <p>{b.fileName ? <button type="button" onClick={() => void showFile()} className={textLink}>Open {b.fileName}</button> : <span className="text-[var(--cc-hot)]">No bill or receipt is attached</span>}</p>
          {b.status === 'approved' ? <Pay key={b.left} bill={b} setup={setup} onPaid={update} /> : null}
          {b.payments.length ? (
            <section>
              <h3 className="text-lg font-bold">{plural(b.payments.length, 'payment')}</h3>
              <ul className="mt-1">{b.payments.map((p) => <li key={p.id} className="flex justify-between gap-4 py-1.5"><span>{formatDay(p.date, { dateStyle: 'medium' })}{p.matched ? ', matched with the bank' : ''}</span><span className="tabular-nums">{cash(p.amount)}</span></li>)}</ul>
            </section>
          ) : null}
          {b.status === 'review' ? <WithReason action="Decline" ask="Why do you decline it?" confirm="Decline the bill" busy={busy} onConfirm={(reason) => void run(async () => update(await accountingApi.declineBill(id, reason)), 'Declined')} /> : null}
          {b.status === 'approved' && !b.paidAmount ? (
            <WithReason action="Back to review" ask="What is wrong?" confirm="Take it back" busy={busy} onConfirm={(reason) => void run(async () => update(await accountingApi.reopenBill(id, reason)), 'Back in review')} />
          ) : null}
          <History events={b.events} />
        </div>
      ) : null}
    </WorkDrawer>
  );
}
