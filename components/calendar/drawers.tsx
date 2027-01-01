import Link from 'next/link';
import { Empty, formatDay, plural, primaryButton, quietButton, rowClass, daysBetween } from '@/components/dashboard/ui';
import { WorkDrawer } from '@/components/teamwork/shared';
import type { CalendarHome, CalendarStay } from '@/lib/calendar-api';
import { ChannelMark } from './home-row';

const LONG: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
const cleaningText: Record<string, string> = {
  scheduled: 'planned',
  in_progress: 'in progress',
  submitted: 'done, waiting for a check',
  flagged: 'needs another look',
  approved: 'done',
};

function Cleanings({ rows }: { rows: CalendarHome['cleanings'] }) {
  return (
    <ul>
      {rows.map((c) => (
        <li key={c.id} className={rowClass}>
          <Link href={`/cleaning?id=${c.id}`} className="font-semibold hover:underline">
            Cleaning on {formatDay(c.date)}
          </Link>
          <div className="text-[var(--cc-mute)]">
            {cleaningText[c.status] ?? c.status}
            {c.cleaner ? `, ${c.cleaner}` : ''}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Issues({ rows }: { rows: CalendarHome['issues'] }) {
  return (
    <ul>
      {rows.map((i) => (
        <li key={i.id} className={rowClass}>
          <Link href={`/issues?id=${i.id}`} className="font-semibold hover:underline">
            {i.title}
          </Link>
          {i.severity ? <div className="text-[var(--cc-mute)]">{i.severity}</div> : null}
        </li>
      ))}
    </ul>
  );
}

export function StayDrawer({ home, stay, onClose }: { home: CalendarHome; stay: CalendarStay; onClose: () => void }) {
  const before = home.stays.find((s) => s.id !== stay.id && s.departure === stay.arrival);
  const after = home.stays.find((s) => s.id !== stay.id && s.arrival === stay.departure);
  const cleanings = home.cleanings.filter((c) => c.date === stay.arrival || c.date === stay.departure);
  return (
    <WorkDrawer
      title={stay.guestName ?? 'Guest'}
      subtitle={home.name}
      onClose={onClose}
      footer={
        stay.link ? (
          <Link href={stay.link} className={primaryButton}>
            Open the chat
          </Link>
        ) : undefined
      }
    >
      {stay.clash ? (
        <p role="alert" className="rounded-xl bg-[var(--cc-rose)] p-3 font-semibold">
          Another booking has the same nights in this home. Check it in your booking system now.
        </p>
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-[var(--cc-mute)]">Arrives</dt>
        <dd className="font-semibold">{formatDay(stay.arrival, LONG)}</dd>
        <dt className="text-[var(--cc-mute)]">Leaves</dt>
        <dd className="font-semibold">{formatDay(stay.departure, LONG)}</dd>
        <dt className="text-[var(--cc-mute)]">Stay</dt>
        <dd className="font-semibold">{plural(daysBetween(stay.arrival, stay.departure), 'night')}</dd>
        <dt className="text-[var(--cc-mute)]">Booked on</dt>
        <dd className="flex items-center gap-2 font-semibold">
          <ChannelMark channel={stay.channel} /> {stay.channel}
        </dd>
      </dl>
      {before || after ? (
        <div className="rounded-xl bg-[var(--cc-sun)] p-3">
          {before ? <p>{before.guestName ?? 'Another guest'} leaves on the arrival day.</p> : null}
          {after ? <p>{after.guestName ?? 'Another guest'} arrives on the departure day.</p> : null}
        </div>
      ) : null}
      {cleanings.length ? <Cleanings rows={cleanings} /> : null}
      {home.issues.length ? (
        <section>
          <h3 className="mb-2 font-bold">Open issues in this home</h3>
          <Issues rows={home.issues} />
        </section>
      ) : null}
    </WorkDrawer>
  );
}

/** Consecutive blocked nights with the same reason, as one line. */
function blocksOf(home: CalendarHome) {
  const blocks: { from: string; to: string; nights: number; reason: string }[] = [];
  let open = false;
  for (const night of home.nights) {
    if (night.state !== 'blocked') {
      open = false;
      continue;
    }
    const reason = night.reason ?? 'Blocked';
    const last = blocks[blocks.length - 1];
    if (open && last.reason === reason) {
      last.to = night.date;
      last.nights++;
    } else blocks.push({ from: night.date, to: night.date, nights: 1, reason });
    open = true;
  }
  return blocks;
}

export function HomeDrawer({ home, onClose }: { home: CalendarHome; onClose: () => void }) {
  const blocks = blocksOf(home);
  return (
    <WorkDrawer
      title={home.name}
      subtitle={[home.title, home.address].filter(Boolean).join(', ') || undefined}
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={quietButton}>
          Close
        </button>
      }
    >
      <section>
        <h3 className="mb-2 font-bold">Open issues</h3>
        {home.issues.length ? <Issues rows={home.issues} /> : <Empty>None.</Empty>}
      </section>
      <section>
        <h3 className="mb-2 font-bold">Blocked nights on this page</h3>
        {blocks.length ? (
          <ul>
            {blocks.map((b) => (
              <li key={b.from} className={rowClass}>
                <div className="font-semibold">{b.reason}</div>
                <div className="text-[var(--cc-mute)]">
                  {b.nights === 1 ? `Night of ${formatDay(b.from)}` : `${formatDay(b.from)} to ${formatDay(b.to)}, ${plural(b.nights, 'night')}`}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{home.calendar.readAt ? 'None.' : 'Not read from your booking system, so check there.'}</Empty>
        )}
      </section>
      {home.cleanings.length ? (
        <section>
          <h3 className="mb-2 font-bold">Cleanings on this page</h3>
          <Cleanings rows={home.cleanings} />
        </section>
      ) : null}
    </WorkDrawer>
  );
}
