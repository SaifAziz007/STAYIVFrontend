'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { formatDay, plural } from '@/components/dashboard/ui';
import { CopyButton } from '@/components/ops/ui';
import { authApi, canViewScreen } from '@/lib/auth';
import type { ChatContext, HomeFacts } from '@/lib/inbox-api';

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };

export function money(amount: number, currency: string): string {
  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: amount % 1 ? 2 : 0,
  });
}

/** "16:00" and "4:00 PM" both become "4:00 PM". */
function clock(time: string): string {
  const match = time.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return time;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function homeHighlights(home: HomeFacts): string[] {
  return [
    home.sleeps ? `Sleeps ${home.sleeps}` : '',
    home.bedrooms ? plural(home.bedrooms, 'bedroom') : '',
    home.bathrooms ? plural(home.bathrooms, 'bathroom') : '',
    home.pool ? 'Pool' : '',
    home.hotTub ? 'Hot tub' : '',
    home.pets === null ? '' : home.pets ? 'Pets allowed' : 'No pets by default',
  ].filter(Boolean);
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="border-t border-[var(--cc-line)] py-4 first:border-t-0">
      <h3 className="mb-2 font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <span className="shrink-0 text-[var(--cc-mute)]">{label}</span>
      <span className="min-w-0 break-words text-right">{children}</span>
    </div>
  );
}

/** Everything about the guest, the stay, the money and the home, beside the chat. */
export function DetailsPane({ context, onClose }: { context: ChatContext; onClose: () => void }) {
  const { guest, stay, payment, home, issues } = context;
  const user = authApi.getUser();
  const party = [
    stay.adults ? plural(stay.adults, 'adult') : '',
    stay.children ? plural(stay.children, 'child', 'children') : '',
    stay.infants ? plural(stay.infants, 'infant') : '',
    stay.pets ? plural(stay.pets, 'pet') : '',
  ].filter(Boolean);

  return (
    <aside
      aria-label="Details"
      className="flex w-[19rem] shrink-0 flex-col overflow-y-auto border-l border-[var(--cc-line)] bg-[var(--cc-card)] px-5 max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-10 max-xl:max-w-full max-xl:shadow-2xl"
    >
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between bg-[var(--cc-card)] px-5 pt-4 pb-2">
        <h2 className="text-lg font-bold">Details</h2>
        <button type="button" onClick={onClose} aria-label="Hide details" className="rounded-full p-2 hover:bg-[var(--cc-sky)]">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <Part title={context.type === 'inquiry' ? 'Asking about' : 'Stay'}>
        {stay.arrival ? (
          <Line label="Arrives">
            {formatDay(stay.arrival, DAY)}
            {home?.checkIn ? `, ${clock(home.checkIn)}` : ''}
          </Line>
        ) : null}
        {stay.departure ? (
          <Line label="Leaves">
            {formatDay(stay.departure, DAY)}
            {home?.checkOut ? `, ${clock(home.checkOut)}` : ''}
          </Line>
        ) : null}
        {stay.nights ? <Line label="Nights">{stay.nights}</Line> : null}
        {party.length ? <Line label="Guests">{party.join(', ')}</Line> : null}
        <Line label="Booked on">{context.channel}</Line>
        {stay.code ? <Line label="Code">{stay.code}</Line> : null}
        {stay.status && /cancel/i.test(stay.status) ? (
          <Line label="Status">
            <strong className="text-[var(--cc-hot)]">Cancelled</strong>
          </Line>
        ) : null}
        {stay.earlyCheckin ? <Line label="Asked for">Early check-in</Line> : null}
        {stay.lateCheckout ? <Line label="Asked for">Late checkout</Line> : null}
      </Part>

      {payment.total || payment.open.length || payment.done.length ? (
        <Part title="Payment">
          {payment.total ? <Line label="Guest pays"><strong>{money(payment.total, payment.currency)}</strong></Line> : null}
          {payment.perNight ? <Line label="Per night">{money(Math.round(payment.perNight), payment.currency)}</Line> : null}
          {payment.payout ? <Line label="We receive">{money(payment.payout, payment.currency)}</Line> : null}
          {payment.open.map((p) => (
            <Link
              key={p.id}
              href="/pending-payments"
              className="mt-2 block rounded-xl bg-[var(--cc-sun)] px-3 py-2 hover:underline"
            >
              <strong>
                {p.paymentType === 'refund' ? 'Refund to decide' : 'Still to collect'}
                {p.amount ? `: ${money(p.amount, payment.currency)}` : ''}
              </strong>
              <span className="block text-sm">{p.reason}</span>
            </Link>
          ))}
          {payment.done.map((p) => (
            <p key={p.id} className="mt-2 text-sm text-[var(--cc-mute)]">
              Done{p.amount ? `: ${money(p.amount, payment.currency)}` : ''}, {p.reason}
            </p>
          ))}
        </Part>
      ) : null}

      <Part title="Guest">
        <Line label="Name">{guest.name}</Line>
        {guest.phone ? (
          <Line label="Phone">
            <span className="inline-flex items-center gap-1.5">{guest.phone} <CopyButton text={guest.phone} /></span>
          </Line>
        ) : null}
        {guest.email ? (
          <div className="py-1">
            <span className="text-[var(--cc-mute)]">Email</span>
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-all">{guest.email}</span>
              <CopyButton text={guest.email} />
            </span>
          </div>
        ) : null}
        {guest.from ? <Line label="From">{guest.from}</Line> : null}
        <Line label="Other stays">{guest.otherStays || 'None yet'}</Line>
      </Part>

      {home ? (
        <Part title="Home">
          {home.picture ? (
            <Image
              src={home.picture}
              alt=""
              width={560}
              height={280}
              unoptimized
              className="mb-3 h-32 w-full rounded-xl object-cover"
            />
          ) : null}
          <p className="font-semibold">{home.name}</p>
          {home.title ? <p className="text-xs text-[var(--cc-mute)]">{home.title}</p> : null}
          <ul className="my-3 flex flex-wrap gap-1.5">
            {homeHighlights(home).map((h) => (
              <li key={h} className="rounded-full bg-[var(--cc-sky)] px-3 py-1 text-sm">{h}</li>
            ))}
          </ul>
          {home.summary ? <p className="text-sm">{home.summary}</p> : null}
          {home.parking ? <p className="mt-2 text-sm"><strong>Parking:</strong> {home.parking}</p> : null}
          <p className="mt-3 flex gap-4 font-semibold">
            {user && canViewScreen(user, 'PROPERTY_SHEETS') ? (
              <Link href={`/property-sheet/${home.id}`} className="underline underline-offset-4">Full sheet</Link>
            ) : null}
            {user && canViewScreen(user, 'PROPERTIES') ? (
              <Link href={`/map?home=${encodeURIComponent(home.key)}`} className="underline underline-offset-4">Map and nearby</Link>
            ) : null}
          </p>
        </Part>
      ) : null}

      {issues.length ? (
        <Part title="Open problems at this home">
          <ul className="space-y-1.5">
            {issues.map((i) => (
              <li key={i.id}>
                <Link href={`/issues?id=${i.id}`} className="hover:underline">{i.title}</Link>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}

      {context.rules.length ? (
        <Part title="Team rules for this stay">
          <ul className="space-y-1">
            {context.rules.map((r) => (
              <li key={r.id}>
                <details>
                  <summary className="cursor-pointer py-1">{r.title}</summary>
                  <p className="pb-2 text-sm text-[var(--cc-mute)]">{r.body}</p>
                </details>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
    </aside>
  );
}
