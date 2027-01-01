import { daysBetween, elapsed, formatDay } from '@/components/dashboard/ui';
import { localToday } from './dashboard-api';
import type { ColumnType, TrackerColumn, TrackerDetail, TrackerRow } from './trackers-api';

export const AUTOMATIC: ColumnType[] = ['created_at', 'created_by', 'updated_at', 'updated_by'];
export const CHOICE_TYPES: ColumnType[] = ['select', 'tags', 'people', 'home', 'checkbox'];

export type Look = Pick<TrackerDetail, 'columns' | 'people' | 'homes'>;

/** What a cell holds, also for the columns StayIV fills in by itself. */
export function valueOf(row: TrackerRow, column: TrackerColumn): unknown {
  switch (column.type) {
    case 'created_at':
      return row.createdAt;
    case 'updated_at':
      return row.updatedAt;
    case 'created_by':
      return [row.createdById];
    case 'updated_by':
      return [row.updatedById];
    default:
      return row.values[column.id] ?? null;
  }
}

export const ago = (day: string) => {
  const days = daysBetween(day, localToday());
  const size = Math.abs(days);
  const text =
    size < 31
      ? `${size} ${size === 1 ? 'day' : 'days'}`
      : size < 365
        ? `${Math.floor(size / 30.4)} ${Math.floor(size / 30.4) === 1 ? 'month' : 'months'}`
        : `${Math.floor(size / 365)} ${Math.floor(size / 365) === 1 ? 'year' : 'years'}`;
  return days === 0 ? 'today' : days > 0 ? `${text} ago` : `in ${text}`;
};

export function numberText(value: number, format?: TrackerColumn['format']) {
  if (format === 'usd') return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const text = value.toLocaleString('en-US', { maximumFractionDigits: 6 });
  return format === 'percent' ? `${text}%` : text;
}

/** A cell as text: for copying, searching, grouping and export. */
export function textOf(row: TrackerRow, column: TrackerColumn, look: Look, forFile = false): string {
  const value = valueOf(row, column);
  if (value === null || value === undefined) return '';
  const label = (id: unknown) => column.options?.find((o) => o.id === id)?.label ?? '';
  const person = (id: string) => look.people.find((p) => p.id === id)?.name ?? '';
  switch (column.type) {
    case 'select':
      return label(value);
    case 'tags':
      return (value as string[]).map(label).filter(Boolean).join(', ');
    case 'people':
    case 'created_by':
    case 'updated_by':
      return (value as string[]).map(person).filter(Boolean).join(', ');
    case 'home':
      return look.homes.find((h) => h.id === value)?.name ?? '';
    case 'checkbox':
      return value ? 'Yes' : '';
    case 'number':
      return forFile ? String(value) : numberText(value as number, column.format);
    case 'date':
      if (forFile) return value as string;
      return column.show === 'ago' ? ago(value as string) : formatDay(value as string, { month: 'short', day: 'numeric', year: 'numeric' });
    case 'created_at':
    case 'updated_at': {
      const at = new Date(value as string);
      if (!forFile && column.show === 'ago') {
        const since = elapsed(value as string, Date.now());
        return since === '0 min' ? 'just now' : `${since} ago`;
      }
      return at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    default:
      return String(value);
  }
}

export const titleOf = (row: TrackerRow, look: Look) =>
  ((row.values[look.columns[0]?.id] as string | undefined) ?? '').trim() || 'Untitled';

export const isFinished = (row: TrackerRow, columns: TrackerColumn[]) =>
  columns.some((c) =>
    c.type === 'checkbox'
      ? !!c.done && row.values[c.id] === true
      : c.type === 'select' && !!c.options?.find((o) => o.id === row.values[c.id])?.done,
  );

/** Days to the first deadline of an item that is not finished, or null. */
export function daysLeft(row: TrackerRow, columns: TrackerColumn[]): number | null {
  if (isFinished(row, columns)) return null;
  const days = columns
    .filter((c) => c.type === 'date' && c.remind && row.values[c.id])
    .map((c) => daysBetween(localToday(), row.values[c.id] as string));
  return days.length ? Math.min(...days) : null;
}

export type Show = 'all' | 'open' | 'mine' | 'due';

export interface View {
  show: Show;
  filters: Record<string, string[]>;
  sort: { id: string; down: boolean } | null;
  group: string | null;
  layout: 'table' | 'board';
  board: string | null;
}

export const PLAIN_VIEW: View = { show: 'all', filters: {}, sort: null, group: null, layout: 'table', board: null };

const key = (id: string) => `stayiv_tracker_view_${id}`;

/** How this person last looked at a tracker. */
export function readView(id: string): View {
  try {
    return { ...PLAIN_VIEW, ...JSON.parse(localStorage.getItem(key(id)) ?? '{}') };
  } catch {
    return PLAIN_VIEW;
  }
}
export function saveView(id: string, view: View) {
  try {
    localStorage.setItem(key(id), JSON.stringify(view));
  } catch {
    // Private windows may refuse; the view is then not remembered.
  }
}

/** Value in a filter for an empty cell. */
export const EMPTY = '-';

const keysOf = (row: TrackerRow, c: TrackerColumn): string[] => {
  const value = valueOf(row, c);
  if (c.type === 'checkbox') return [value ? 'yes' : EMPTY];
  const list = (Array.isArray(value) ? value : value === null ? [] : [value]) as string[];
  return list.length ? list : [EMPTY];
};

export function matches(row: TrackerRow, view: View, query: string, look: Look, me: string | null): boolean {
  const { columns } = look;
  if (view.show === 'open' && isFinished(row, columns)) return false;
  if (view.show === 'mine' && !columns.some((c) => c.type === 'people' && ((row.values[c.id] as string[]) ?? []).includes(me ?? '')))
    return false;
  if (view.show === 'due') {
    const left = daysLeft(row, columns);
    if (left === null || left > 7) return false;
  }
  for (const c of columns) {
    const wanted = view.filters[c.id];
    if (wanted?.length && !keysOf(row, c).some((k) => wanted.includes(k))) return false;
  }
  if (!query) return true;
  const text = columns.map((c) => textOf(row, c, look)).join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** Empty cells always go last, in either direction. */
export function sorter(look: Look, sort: View['sort']) {
  const c = look.columns.find((x) => x.id === sort?.id);
  if (!c || !sort) return () => 0;
  const rank = (row: TrackerRow): string | number | null => {
    const value = valueOf(row, c);
    if (value === null || value === undefined) return null;
    if (c.type === 'select') {
      const at = c.options?.findIndex((o) => o.id === value) ?? -1;
      return at < 0 ? null : at;
    }
    if (c.type === 'checkbox') return 1;
    if (typeof value === 'number') return value;
    if (['date', 'created_at', 'updated_at'].includes(c.type)) return String(value);
    return textOf(row, c, look).toLowerCase() || null;
  };
  return (a: TrackerRow, b: TrackerRow) => {
    const [x, y] = [rank(a), rank(b)];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const order =
      typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true });
    return sort.down ? -order : order;
  };
}

export interface Group {
  key: string;
  label: string;
  color?: string;
  rows: TrackerRow[];
}

/** Items by the choices of one column, in the order of the choices. */
export function groupRows(rows: TrackerRow[], c: TrackerColumn, look: Look, keepEmpty = false): Group[] {
  const groups = new Map<string, Group>();
  if (c.type === 'select')
    for (const o of c.options ?? []) groups.set(o.id, { key: o.id, label: o.label, color: o.color, rows: [] });
  for (const row of rows) {
    const k = keysOf(row, c).join(',');
    let g = groups.get(k);
    if (!g) {
      const empty = k === EMPTY;
      const label = c.type === 'checkbox' ? `${c.name}: ${empty ? 'no' : 'yes'}` : empty ? `No ${c.name.toLowerCase()}` : textOf(row, c, look);
      groups.set(k, (g = { key: k, label, rows: [] }));
    }
    g.rows.push(row);
  }
  if (keepEmpty && !groups.has(EMPTY)) groups.set(EMPTY, { key: EMPTY, label: `No ${c.name.toLowerCase()}`, rows: [] });
  const all = [...groups.values()].filter((g) => keepEmpty || g.rows.length);
  if (c.type !== 'select') all.sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }));
  return [...all.filter((g) => g.key !== EMPTY), ...all.filter((g) => g.key === EMPTY)];
}

/** Cells copied from Excel, Google Sheets or this table. */
export function parseCells(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  const s = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell && /^"(?:[^"]|"")*"(?:\t|\n|$)/.test(s.slice(i))) quoted = true;
    else if (ch === '\t' || ch === '\n') {
      rows.at(-1)!.push(cell);
      cell = '';
      if (ch === '\n') rows.push([]);
    } else cell += ch;
  }
  rows.at(-1)!.push(cell);
  return rows;
}
export const toCells = (rows: string[][]) =>
  rows.map((r) => r.map((c) => (/["\t\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join('\t')).join('\n');

export const TYPES: { type: ColumnType; name: string; hint: string }[] = [
  { type: 'text', name: 'Text', hint: 'Notes, unit numbers, anything you write' },
  { type: 'select', name: 'One choice', hint: 'Status or priority, with colours' },
  { type: 'tags', name: 'Several choices', hint: 'Labels; an item can have more than one' },
  { type: 'people', name: 'People', hint: 'Who is responsible. They are notified.' },
  { type: 'date', name: 'Date', hint: 'Due dates, with reminders' },
  { type: 'home', name: 'Home', hint: 'One of your properties' },
  { type: 'number', name: 'Number', hint: 'Amounts, money, percentages' },
  { type: 'checkbox', name: 'Checkbox', hint: 'Yes or no' },
  { type: 'rating', name: 'Stars', hint: 'One to five' },
  { type: 'link', name: 'Link', hint: 'A web address' },
  { type: 'email', name: 'Email', hint: 'Opens your email when clicked' },
  { type: 'phone', name: 'Phone', hint: 'Calls when tapped' },
  { type: 'created_at', name: 'Added on', hint: 'Filled in by StayIV' },
  { type: 'created_by', name: 'Added by', hint: 'Filled in by StayIV' },
  { type: 'updated_at', name: 'Last edited', hint: 'Filled in by StayIV' },
  { type: 'updated_by', name: 'Last edited by', hint: 'Filled in by StayIV' },
];
