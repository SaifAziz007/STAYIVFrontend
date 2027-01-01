'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, Download } from 'lucide-react';
import { toast } from 'sonner';
import { CHANNEL_COLORS, ChannelMark } from '@/components/calendar/home-row';
import { Empty, Face, formatDay, plural, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { money } from '@/components/inbox/details-pane';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { usePageHeader } from '@/components/layout/page-header-context';
import { WorkDrawer } from '@/components/teamwork/shared';
import { Button } from '@/components/ui/button';
import { localToday } from '@/lib/dashboard-api';
import { chatLink } from '@/lib/inbox-api';
import { errorMessage } from '@/lib/ops-api';
import {
  reservationsApi,
  type Attention,
  type ReservationList,
  type ReservationQuery,
  type ReservationRow,
  type SortKey,
} from '@/lib/reservations-api';
import { cn } from '@/lib/utils';

const PAGE = 50;
const WHEN = [
  { value: 'current', label: 'Now and coming up' },
  { value: 'in_house', label: 'In the home now' },
  { value: 'arriving_today', label: 'Arriving today' },
  { value: 'leaving_today', label: 'Leaving today' },
  { value: 'next_7_days', label: 'Arriving in the next 7 days' },
  { value: 'upcoming', label: 'Coming up' },
  { value: 'past', label: 'Stay is over' },
  { value: 'all', label: 'All dates' },
  { value: 'cancelled', label: 'Cancelled' },
];
const ATTENTION: { value: Attention; label: string }[] = [
  { value: 'waiting', label: 'Guest is waiting' },
  { value: 'payment', label: 'Payment open' },
  { value: 'issue', label: 'Problem at the home' },
  { value: 'pets', label: 'Brings a pet' },
  { value: 'rule', label: 'Reply against a rule' },
];
const attentionLabel = (value: Attention) => ATTENTION.find((a) => a.value === value)?.label ?? value;

const COLUMNS: { key: SortKey | null; label: string; className?: string }[] = [
  { key: 'guest', label: 'Guest' },
  { key: 'home', label: 'Home' },
  { key: 'arrival', label: 'Stay' },
  { key: 'nights', label: 'Nights', className: 'text-right' },
  { key: null, label: 'Guests' },
  { key: null, label: 'Needs attention' },
  { key: 'total', label: 'Total', className: 'text-right' },
];

function party(r: ReservationRow): string {
  return [
    plural(r.adults + r.children, 'guest'),
    r.infants ? plural(r.infants, 'infant') : '',
    r.pets ? plural(r.pets, 'pet') : '',
  ]
    .filter(Boolean)
    .join(', ');
}

const stayText = (r: ReservationRow) =>
  r.arrival && r.departure ? `${formatDay(r.arrival)} to ${formatDay(r.departure)}` : 'No dates';

/** A cell a spreadsheet will not run as a formula. */
function cell(value: string | number | null): string {
  if (typeof value === 'number') return String(value);
  const text = value ?? '';
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

function toCsv(rows: ReservationRow[]): string {
  const head = ['Code', 'Guest', 'Home', 'Channel', 'Arrives', 'Leaves', 'Nights', 'Adults', 'Children', 'Infants', 'Pets', 'Total', 'Currency', 'Needs attention'];
  const lines = rows.map((r) =>
    [
      r.code, r.guestName, r.homeName, r.channel, r.arrival, r.departure, r.nights, r.adults, r.children, r.infants, r.pets, r.total, r.currency,
      r.attention.map(attentionLabel).join('; '),
    ]
      .map(cell)
      .join(','),
  );
  return [head.join(','), ...lines].join('\r\n');
}

function AttentionTags({ row }: { row: ReservationRow }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {row.attention.map((a) => (
        <span
          key={a}
          className={cn(
            'whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm',
            a === 'pets' ? 'bg-[var(--cc-sky)]' : a === 'issue' || a === 'payment' ? 'bg-[var(--cc-sun)]' : 'bg-[var(--cc-rose)]',
          )}
        >
          {attentionLabel(a)}
        </span>
      ))}
    </span>
  );
}

function StayDrawer({ row, onClose }: { row: ReservationRow; onClose: () => void }) {
  const lines: [string, string][] = [
    ['Arrives', row.arrival ? formatDay(row.arrival, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Not known'],
    ['Leaves', row.departure ? formatDay(row.departure, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Not known'],
    ['Nights', String(row.nights ?? '')],
    ['Guests', party(row)],
    ['Booked on', row.channel],
    ['Code', row.code ?? ''],
    ['Total', row.total ? money(row.total, row.currency) : ''],
    ['Per night', row.total && row.nights ? money(Math.round(row.total / row.nights), row.currency) : ''],
    ['Mood', row.mood ?? ''],
  ];
  return (
    <WorkDrawer
      title={row.guestName}
      subtitle={row.homeName}
      onClose={onClose}
      footer={
        <>
          {row.arrival ? (
            <Link href="/calendar" className={quietButton}>Open the calendar</Link>
          ) : null}
          {row.chat ? (
            <Link href={chatLink(row.chat, 'reservation')} className={primaryButton}>Open the chat</Link>
          ) : null}
        </>
      }
    >
      {row.state === 'cancelled' ? <p className="font-semibold text-[var(--cc-hot)]">This booking is cancelled.</p> : null}
      {row.attention.length ? <AttentionTags row={row} /> : null}
      <dl>
        {lines
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-t border-[var(--cc-line)] py-2.5">
              <dt className="text-[var(--cc-mute)]">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
      </dl>
    </WorkDrawer>
  );
}

function Reservations() {
  const router = useRouter();
  const params = useSearchParams();
  const text = params.toString();
  const get = (key: string) => params.get(key) ?? '';
  const listOf = (key: string) => get(key).split(',').filter(Boolean);
  const when = WHEN.find((w) => w.value === params.get('when'))?.value ?? 'current';
  const sort = (params.get('sort') as SortKey) || 'arrival';
  // Finished stays read best from the newest down.
  const order = (params.get('order') as 'asc' | 'desc') || (['past', 'all', 'cancelled'].includes(when) ? 'desc' : 'asc');

  const [list, setList] = useState<ReservationList | null>(null);
  const [options, setOptions] = useState<Awaited<ReturnType<typeof reservationsApi.options>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState({ text, size: PAGE });
  const [open, setOpen] = useState<ReservationRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const size = count.text === text ? count.size : PAGE;

  const query = useMemo((): ReservationQuery => {
    const p = new URLSearchParams(text);
    const value = (key: string) => p.get(key) || undefined;
    return {
      period: when === 'cancelled' ? 'all' : when,
      status: when === 'cancelled' ? 'cancelled' : undefined,
      from: value('from'),
      to: value('to'),
      homes: value('homes'),
      channels: value('channels'),
      attention: value('attention'),
      search: value('search'),
      sort,
      order,
      limit: size,
    };
  }, [text, when, sort, order, size]);

  const set = (patch: Record<string, string | string[]>) => {
    const next = new URLSearchParams(text);
    for (const [key, value] of Object.entries(patch)) {
      if (value.length) next.set(key, String(value));
      else next.delete(key);
    }
    router.replace(`/reservations${next.size ? `?${next}` : ''}`, { scroll: false });
  };

  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await reservationsApi.list(query);
      if (mine !== turn.current) return;
      setList(next);
      setError(null);
    } catch (e) {
      if (mine === turn.current) setError(errorMessage(e, 'The reservations did not load.'));
    }
  }, [query]);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);
  useEffect(() => {
    reservationsApi
      .options()
      .then(setOptions)
      .catch(() => {
        // The home and channel dropdowns stay empty; the rest still works.
      });
  }, []);

  const exportCsv = useCallback(async () => {
    setExporting(true);
    try {
      const all = await reservationsApi.list({ ...query, limit: 5000 });
      const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(all.data)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `reservations-${localToday()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      if (all.total > all.data.length) toast.warning(`The file has the first ${all.data.length} of ${all.total} reservations. Filter them to get the rest.`);
    } catch (e) {
      toast.error(errorMessage(e, 'The file could not be made.'));
    } finally {
      setExporting(false);
    }
  }, [query]);
  const actions = useMemo(
    () => (
      <Button variant="outline" disabled={exporting} onClick={() => void exportCsv()}>
        <Download className="mr-2 h-4 w-4" />
        {exporting ? 'Making the file…' : 'Download list'}
      </Button>
    ),
    [exporting, exportCsv],
  );
  usePageHeader({ title: 'Reservations', description: 'Find any booking and see what needs attention', actions });

  const filtered = ['when', 'from', 'to', 'homes', 'channels', 'attention', 'search'].some((key) => params.get(key));
  const sum = list?.summary;
  const figures = sum
    ? [
        [sum.bookings.toLocaleString('en-US'), sum.bookings === 1 ? 'booking' : 'bookings'],
        [sum.nights.toLocaleString('en-US'), sum.nights === 1 ? 'night' : 'nights'],
        ...(sum.money && !sum.money.mixed
          ? [
              [money(Math.round(sum.money.total), sum.money.currency), 'booked in total'],
              ...(sum.money.perNight ? [[money(Math.round(sum.money.perNight), sum.money.currency), 'average per night']] : []),
            ]
          : []),
      ]
    : [];

  return (
    <div className={cn(THEME, CHANNEL_COLORS, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={get('search')} onChange={(search) => set({ search })} placeholder="Search guest, home or code" className="w-64" />
        <Picker label="When" any={null} choices={WHEN} selected={[when]} onChange={([value]) => set({ when: value === 'current' ? '' : value, order: '' })} />
        <Picker label="Home" any="Every home" multiple choices={(options?.homes ?? []).map((h) => ({ value: h.key, label: h.name }))} selected={listOf('homes')} onChange={(homes) => set({ homes })} />
        <Picker label="Channel" any="Every channel" multiple choices={(options?.channels ?? []).map((c) => ({ value: c.key, label: c.name }))} selected={listOf('channels')} onChange={(channels) => set({ channels })} />
        <Picker label="Needs attention" multiple choices={ATTENTION.map((a) => ({ ...a, count: list?.attention[a.value] }))} selected={listOf('attention')} onChange={(attention) => set({ attention })} />
        <label className="flex items-center gap-2">
          <span className="text-[var(--cc-mute)]">Staying from</span>
          <input type="date" value={get('from')} max={get('to') || undefined} onChange={(e) => set({ from: e.target.value })} className="h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 dark:[color-scheme:dark]" />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-[var(--cc-mute)]">to</span>
          <input type="date" value={get('to')} min={get('from') || undefined} onChange={(e) => set({ to: e.target.value })} className="h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 dark:[color-scheme:dark]" />
        </label>
        {filtered ? (
          <button type="button" onClick={() => router.replace('/reservations', { scroll: false })} className="h-10 px-2 font-semibold underline underline-offset-4">
            Clear
          </button>
        ) : null}
      </div>

      <div aria-live="polite" className="my-5 flex min-h-12 flex-wrap gap-x-10 gap-y-3">
        {figures.map(([value, label]) => (
          <p key={label}>
            <strong className="text-2xl text-[var(--cc-num)]">{value}</strong> <span className="text-[var(--cc-mute)]">{label}</span>
          </p>
        ))}
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
          <p>{error}</p>
          <button type="button" onClick={() => void load()} className={cn(quietButton, 'mt-3')}>Try again</button>
        </div>
      ) : null}

      {!list && !error ? <Empty>Loading reservations…</Empty> : null}
      {list && !list.data.length ? (
        <div className="rounded-2xl bg-[var(--cc-card)] px-6 pt-2 pb-6">
          <Empty>{filtered ? 'No reservations match these filters.' : 'No current or coming reservations.'}</Empty>
        </div>
      ) : null}
      {list?.data.length ? (
        <div className="overflow-x-auto rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]">
          <table className="w-full min-w-[60rem] text-left">
            <thead>
              <tr className="text-sm text-[var(--cc-mute)]">
                {COLUMNS.map((c) => (
                  <th key={c.label} scope="col" aria-sort={c.key === sort ? (order === 'asc' ? 'ascending' : 'descending') : undefined} className={cn('px-4 py-3 font-semibold first:pl-5 last:pr-5', c.className)}>
                    {c.key ? (
                      <button
                        type="button"
                        onClick={() => set({ sort: c.key ?? '', order: c.key === sort && order === 'asc' ? 'desc' : 'asc' })}
                        className="inline-flex items-center gap-1 hover:text-[var(--cc-ink)]"
                      >
                        {c.label}
                        {c.key === sort ? order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r.id} data-stay={r.id} onClick={() => setOpen(r)} className="cursor-pointer border-t border-[var(--cc-line)] hover:bg-[var(--cc-sky)]">
                  <td className="py-3 pr-4 pl-5">
                    <span className="flex items-center gap-3">
                      <Face name={r.guestName} />
                      <span className="min-w-0">
                        <button type="button" className="block max-w-48 truncate text-left font-semibold hover:underline">{r.guestName}</button>
                        <span className="flex items-center gap-2 text-sm text-[var(--cc-mute)]">
                          <ChannelMark channel={r.channel} />
                          {r.channel}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold whitespace-nowrap">{r.homeName}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {stayText(r)}
                    <span className="block text-sm text-[var(--cc-mute)]">
                      {{ in_house: 'In the home now', upcoming: 'Coming up', past: 'Over', cancelled: 'Cancelled' }[r.state]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.nights}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{party(r)}</td>
                  <td className="px-4 py-3"><AttentionTags row={r} /></td>
                  <td className="py-3 pr-5 pl-4 text-right tabular-nums">{r.total ? money(Math.round(r.total), r.currency) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {list && list.data.length < list.total ? (
        <div className="pt-5 text-center">
          <button type="button" onClick={() => setCount({ text, size: size + PAGE })} className={quietButton}>Show more</button>
          <p className="mt-2 text-sm text-[var(--cc-mute)]">{list.data.length} of {list.total}</p>
        </div>
      ) : null}
      {open ? <StayDrawer row={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

export default function ReservationsPage() {
  return (
    <Suspense>
      <Reservations />
    </Suspense>
  );
}
