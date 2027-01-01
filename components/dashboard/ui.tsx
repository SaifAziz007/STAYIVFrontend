import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Command center colours, scoped to the page so the rest of the app is untouched. */
export const THEME = cn(
  '[--cc-deep:#0b4f5c] [--cc-teal:#0e7c86] [--cc-soft:#8cc0c6] [--cc-ink:#10242a] [--cc-mute:#4b6067]',
  '[--cc-line:#dfe7e9] [--cc-card:#ffffff] [--cc-hot:#c43d26] [--cc-num:#0b4f5c]',
  '[--cc-good:#1d6b4a] [--cc-bar:#8fa3a8] [--cc-rose:#fde5dc] [--cc-sun:#fdf0c8] [--cc-sky:#dcecef]',
  'dark:[--cc-deep:#0d4450] dark:[--cc-teal:#3aa6b0] dark:[--cc-soft:#2b626a] dark:[--cc-ink:#f1f5f5] dark:[--cc-mute:#a9b6b9]',
  'dark:[--cc-line:#2c3436] dark:[--cc-card:#161a1b] dark:[--cc-hot:#ff9178] dark:[--cc-num:#7fd0d8]',
  'dark:[--cc-good:#7fd6ad] dark:[--cc-bar:#6d7f84] dark:[--cc-rose:#3a221c] dark:[--cc-sun:#332b14] dark:[--cc-sky:#182c30]',
);

export function Panel({
  title,
  note,
  className,
  children,
}: {
  title: string;
  note?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn('flex min-w-0 flex-col rounded-2xl bg-[var(--cc-card)] p-6', className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-lg font-bold leading-tight">{title}</h2>
        {note ? <span className="text-sm text-[var(--cc-mute)]">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[15px] text-[var(--cc-mute)]">{children}</p>;
}

export const rowClass = 'border-t border-[var(--cc-line)] py-3';

const FACES = ['#ffd2b8', '#cfe3ff', '#f9c9d4', '#c9ead9', '#e4d5f7', '#ffe49b'];

export function Face({ name }: { name: string | null }) {
  const key = [...(name ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#10242a]"
      style={{ background: name ? FACES[key % FACES.length] : '#d5dfe1' }}
    >
      {name ? name.trim().charAt(0).toUpperCase() : '·'}
    </span>
  );
}

export const primaryButton =
  'inline-flex h-11 items-center justify-center rounded-full bg-[var(--cc-deep)] px-5 font-semibold text-white hover:opacity-90 disabled:opacity-60';
export const quietButton =
  'inline-flex h-11 items-center justify-center rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-5 font-semibold hover:bg-[var(--cc-sky)] disabled:opacity-60';

export function usd(n: number): string {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

/** One horizontal bar per row, longest first; the value sits beside the name, never inside the bar. */
export function Bars({ rows, color }: { rows: { name: string; value: number; label: string }[]; color: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="mt-5 grid gap-4">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1 flex justify-between gap-3">
            <span>{r.name}</span>
            <strong>{r.label}</strong>
          </div>
          <div className="h-3 rounded-r" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
        </li>
      ))}
    </ul>
  );
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Short elapsed time: "48 min", "5 h", "3 days". */
export function elapsed(since: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - new Date(since).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / 1440)} days`;
}

/** Format a YYYY-MM-DD date without shifting it across time zones. */
export function formatDay(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
