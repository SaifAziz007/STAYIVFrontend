'use client';

import { useState, type ReactNode } from 'react';
import { Check, ExternalLink, Plus, Star } from 'lucide-react';
import { formatDay, THEME } from '@/components/dashboard/ui';
import { PopoverContent } from '@/components/ui/popover';
import type { TrackerColumn, TrackerRow } from '@/lib/trackers-api';
import { ago, daysLeft, type Look, textOf, valueOf } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';

export const CHIP: Record<string, string> = {
  gray: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
  blue: 'bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100',
  green: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
  yellow: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
  orange: 'bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100',
  red: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
  purple: 'bg-purple-100 text-purple-900 dark:bg-purple-900 dark:text-purple-100',
  teal: 'bg-teal-100 text-teal-900 dark:bg-teal-900 dark:text-teal-100',
};

export function Chip({ color = 'gray', children }: { color?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-block max-w-full shrink-0 truncate rounded-md px-2 py-0.5 text-sm font-medium', CHIP[color] ?? CHIP.gray)}>
      {children}
    </span>
  );
}

const FACES = ['#ffd2b8', '#cfe3ff', '#f9c9d4', '#c9ead9', '#e4d5f7', '#ffe49b'];
export function Who({ name }: { name: string }) {
  const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#10242a]"
        style={{ background: FACES[sum % FACES.length] }}
      >
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

/** A cell to read. `wrap` is for the drawer and the board, where there is room. */
export function CellView({ row, column, look, wrap }: { row: TrackerRow; column: TrackerColumn; look: Look; wrap?: boolean }) {
  const value = valueOf(row, column);
  if (column.type === 'checkbox')
    return (
      <span
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded border',
          value ? 'border-[var(--cc-teal)] bg-[var(--cc-teal)] text-white' : 'border-[var(--cc-bar)]',
        )}
      >
        {value ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
        <span className="sr-only">{value ? 'Yes' : 'No'}</span>
      </span>
    );
  if (value === null || value === undefined) return null;
  const text = textOf(row, column, look);
  switch (column.type) {
    case 'select':
    case 'tags': {
      const ids = (Array.isArray(value) ? value : [value]) as string[];
      return (
        <span className={cn('flex min-w-0 gap-1', wrap && 'flex-wrap')}>
          {ids.map((id) => {
            const o = column.options?.find((x) => x.id === id);
            return o ? (
              <Chip key={id} color={o.color}>
                {o.label}
              </Chip>
            ) : null;
          })}
        </span>
      );
    }
    case 'people':
    case 'created_by':
    case 'updated_by':
      return (
        <span className={cn('flex min-w-0 gap-2', wrap && 'flex-wrap')}>
          {(value as string[]).map((id) => {
            const name = look.people.find((p) => p.id === id)?.name;
            return name ? <Who key={id} name={name} /> : null;
          })}
        </span>
      );
    case 'date': {
      const left = column.remind ? daysLeft({ ...row }, [column, ...look.columns.filter((c) => c.type !== 'date')]) : null;
      const late = left !== null && left < 0;
      return (
        <span className={cn('truncate', late && 'font-semibold text-[var(--cc-hot)]', left === 0 && 'font-semibold')}>
          {left === 0
            ? 'Today'
            : left === 1
              ? 'Tomorrow'
              : late
                ? `${formatDay(value as string)} · ${ago(value as string).replace(' ago', ' late')}`
                : text}
        </span>
      );
    }
    case 'rating':
      return (
        <span className="flex gap-0.5" aria-label={`${String(value)} of 5 stars`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className={cn('h-4 w-4', n <= (value as number) ? 'fill-amber-400 text-amber-500' : 'text-[var(--cc-bar)]')} aria-hidden="true" />
          ))}
        </span>
      );
    case 'link':
    case 'email':
    case 'phone': {
      const href = column.type === 'link' ? text : column.type === 'email' ? `mailto:${text}` : `tel:${text.replace(/[^\d+]/g, '')}`;
      return (
        <a
          href={href}
          tabIndex={-1}
          target={column.type === 'link' ? '_blank' : undefined}
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="inline-flex min-w-0 items-center gap-1 text-[var(--cc-num)] underline underline-offset-2"
        >
          <span className="truncate">{text.replace(/^https?:\/\/(www\.)?/, '')}</span>
          {column.type === 'link' ? <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
        </a>
      );
    }
    default:
      return <span className={wrap ? 'whitespace-pre-wrap break-words' : 'truncate'}>{wrap ? text : text.replace(/\s*\n\s*/g, ' ')}</span>;
  }
}

/** The list to choose from in choice, people and home columns. Must stand inside a Popover. */
export function ChoiceList({
  column,
  look,
  value,
  onChange,
  onClose,
  onCreate,
}: {
  column: TrackerColumn;
  look: Look;
  value: unknown;
  onChange: (value: unknown) => void;
  onClose: () => void;
  /** Makes a new choice and returns its id. */
  onCreate: (label: string) => Promise<string | null>;
}) {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const many = column.type === 'tags' || column.type === 'people';
  const [chosen, setChosen] = useState<string[]>(() => (Array.isArray(value) ? value : value ? [value as string] : []));
  const all: { id: string; label: string; color?: string; note?: string | null }[] =
    column.type === 'people'
      ? look.people.filter((p) => p.access || chosen.includes(p.id)).map((p) => ({ id: p.id, label: p.name, note: p.job }))
      : column.type === 'home'
        ? look.homes.map((h) => ({ id: h.id, label: h.name }))
        : (column.options ?? []);
  const q = query.trim().toLowerCase();
  const shown = all.filter((o) => `${o.label} ${o.note ?? ''}`.toLowerCase().includes(q));
  const canCreate = (column.type === 'select' || column.type === 'tags') && !!q && !all.some((o) => o.label.toLowerCase() === q);
  const count = shown.length + (canCreate ? 1 : 0);

  const pick = (id: string) => {
    if (!many) {
      onChange(chosen.includes(id) ? null : id);
      onClose();
      return;
    }
    const next = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
    setChosen(next);
    onChange(next.length ? next : null);
  };
  const create = async () => {
    if (busy) return;
    setBusy(true);
    const id = await onCreate(query.trim());
    setBusy(false);
    if (!id) return;
    setQuery('');
    pick(id);
  };
  const choose = (i: number) => (i < shown.length ? pick(shown[i].id) : void create());
  const row = 'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--cc-sky)]';

  return (
    <PopoverContent
      align="start"
      onKeyDown={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      className={cn(THEME, 'z-[70] w-72 rounded-2xl border-[var(--cc-line)] bg-[var(--cc-card)] p-2 text-[15px] text-[var(--cc-ink)]')}
    >
      <input
        autoFocus
        value={query}
        aria-label={`Search ${column.name}`}
        placeholder={column.type === 'people' ? 'Search people' : column.type === 'home' ? 'Search homes' : 'Search or write a new choice'}
        onChange={(e) => {
          setQuery(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setAt((n) => (count ? (n + (e.key === 'ArrowDown' ? 1 : count - 1)) % count : 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (count) choose(at);
          } else if (e.key === 'Tab') {
            e.preventDefault();
            onClose();
          }
        }}
        className="mb-1 h-10 w-full rounded-lg border border-[var(--cc-line)] bg-transparent px-3 placeholder:text-[var(--cc-mute)]"
      />
      <div className="max-h-72 overflow-y-auto">
        {shown.map((o, i) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={chosen.includes(o.id)}
            onClick={() => pick(o.id)}
            ref={i === at ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
            className={cn(row, i === at && 'bg-[var(--cc-sky)]')}
          >
            <Check className={cn('h-4 w-4 shrink-0', !chosen.includes(o.id) && 'invisible')} aria-hidden="true" />
            {column.type === 'people' ? <Who name={o.label} /> : o.color ? <Chip color={o.color}>{o.label}</Chip> : <span className="truncate">{o.label}</span>}
            {o.note ? <span className="ml-auto truncate text-sm text-[var(--cc-mute)]">{o.note}</span> : null}
          </button>
        ))}
        {canCreate ? (
          <button type="button" disabled={busy} onClick={() => void create()} className={cn(row, at === shown.length && 'bg-[var(--cc-sky)]')}>
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" /> Add “{query.trim()}”
          </button>
        ) : null}
        {!count ? (
          <p className="px-2.5 py-2 text-[var(--cc-mute)]">{all.length ? 'Nothing matches.' : 'No choices yet. Write one above.'}</p>
        ) : null}
      </div>
      {chosen.length ? (
        <button
          type="button"
          className={cn(row, 'mt-1 text-[var(--cc-mute)]')}
          onClick={() => {
            onChange(null);
            onClose();
          }}
        >
          Clear
        </button>
      ) : null}
    </PopoverContent>
  );
}

/** Text typed in a field as the value of its column; undefined when it does not fit. */
export function typedValue(column: TrackerColumn, text: string): { value: unknown } | { error: string } {
  const s = text.trim();
  if (!s) return { value: null };
  if (column.type === 'number') {
    const n = Number(s.replace(/[\s,$€£%]/g, ''));
    return Number.isFinite(n) ? { value: n } : { error: `${column.name}: this is not a number` };
  }
  return { value: column.type === 'text' ? text : s };
}
export const fieldText = (value: unknown) => (value === null || value === undefined ? '' : String(value));
