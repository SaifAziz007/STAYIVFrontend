'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpAZ,
  Bell,
  ChevronDown,
  ChevronRight,
  Group as GroupIcon,
  Maximize2,
  MessageCircle,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { plural, THEME } from '@/components/dashboard/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { TrackerColumn, TrackerDetail, TrackerRow, Values } from '@/lib/trackers-api';
import { AUTOMATIC, CHOICE_TYPES, EMPTY, type Group, numberText, parseCells, textOf, toCells, type View } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';
import { CellView, Chip, ChoiceList, fieldText, typedValue } from './cells';
import type { Patch } from './use-tracker';

const ROW = 42;
const HEAD = 42;
const GUTTER = 44;
const SPARE = 8;
const OPENS_LIST = ['select', 'tags', 'people', 'home'];
const DEFAULT_WIDTH: Partial<Record<TrackerColumn['type'], number>> = { checkbox: 120, rating: 130, number: 130, date: 190, people: 200, home: 180 };
export const widthOf = (c: TrackerColumn) => c.width ?? DEFAULT_WIDTH[c.type] ?? 170;

interface Spot {
  row: string;
  col: string;
}
interface Editing extends Spot {
  text?: string;
}
type Item = { kind: 'group'; group: Group } | { kind: 'row'; row: TrackerRow };

export interface GridActions {
  change: (patches: Patch[]) => void;
  paste: (rowIds: string[], columnIds: string[], cells: string[][]) => void;
  undo: () => void;
  open: (rowId: string) => void;
  add: (values?: Values) => void;
  option: (columnId: string, label: string) => Promise<string | null>;
  editColumn: (columnId: string) => void;
  addColumn: () => void;
  moveColumn: (columnId: string, by: -1 | 1) => void;
  resizeColumn: (columnId: string, width: number) => void;
  removeColumn: (columnId: string) => void;
  sort: (sort: View['sort']) => void;
  group: (columnId: string | null) => void;
  pick: (ids: string[]) => void;
}

export function TrackerGrid({
  tracker,
  rows,
  groups,
  groupColumn,
  sort,
  picked,
  start,
  height,
  actions,
}: {
  tracker: TrackerDetail;
  rows: TrackerRow[];
  groups: Group[] | null;
  groupColumn: string | null;
  sort: View['sort'];
  picked: string[];
  /** A row that was just added and should be written in. */
  start: { id: string } | null;
  height?: number;
  actions: GridActions;
}) {
  const { columns } = tracker;
  const box = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ top: 0, height: 800 });
  const [cursor, setCursor] = useState<Spot | null>(null);
  const [anchor, setAnchor] = useState<Spot | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  const [dragWidth, setDragWidth] = useState<{ id: string; width: number } | null>(null);
  const [seenStart, setSeenStart] = useState(start);
  const dragging = useRef(false);

  if (start !== seenStart && start && rows.some((r) => r.id === start.id)) {
    setSeenStart(start);
    const spot = { row: start.id, col: columns[0].id };
    setCursor(spot);
    setAnchor(spot);
    setEditing(spot);
  }

  const items = useMemo<Item[]>(
    () =>
      groups
        ? groups.flatMap((group): Item[] => [
            { kind: 'group', group },
            ...(closed.includes(group.key) ? [] : group.rows.map((row): Item => ({ kind: 'row', row }))),
          ])
        : rows.map((row) => ({ kind: 'row', row })),
    [closed, groups, rows],
  );
  /** Rows in the order on the screen, without group titles. */
  const order = useMemo(() => items.flatMap((i) => (i.kind === 'row' ? [i.row] : [])), [items]);
  const rowAt = useMemo(() => new Map(order.map((r, i) => [r.id, i])), [order]);
  const itemAt = useMemo(() => new Map(items.flatMap((x, i) => (x.kind === 'row' ? [[x.row.id, i] as const] : []))), [items]);
  const colAt = useMemo(() => new Map(columns.map((c, i) => [c.id, i])), [columns]);
  const width = useCallback((c: TrackerColumn) => (dragWidth?.id === c.id ? dragWidth.width : widthOf(c)), [dragWidth]);
  const total = GUTTER + columns.reduce((n, c) => n + width(c), 0) + 56;

  const range = useMemo(() => {
    if (!cursor || !anchor) return null;
    const [r1, r2] = [rowAt.get(anchor.row), rowAt.get(cursor.row)];
    const [c1, c2] = [colAt.get(anchor.col), colAt.get(cursor.col)];
    if (r1 === undefined || r2 === undefined || c1 === undefined || c2 === undefined) return null;
    return { top: Math.min(r1, r2), bottom: Math.max(r1, r2), left: Math.min(c1, c2), right: Math.max(c1, c2) };
  }, [anchor, cursor, rowAt, colAt]);
  const many = !!range && (range.top !== range.bottom || range.left !== range.right);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScroll((s) => ({ ...s, height: el.clientHeight }));
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  // Keeps the chosen cell in sight.
  useEffect(() => {
    const el = box.current;
    const i = cursor ? itemAt.get(cursor.row) : undefined;
    const c = cursor ? colAt.get(cursor.col) : undefined;
    if (!el || i === undefined || c === undefined) return;
    const top = i * ROW;
    const view = el.clientHeight - HEAD * 2;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW > el.scrollTop + view) el.scrollTop = top + ROW - view;
    if (c === 0) return;
    const stuck = window.matchMedia('(min-width: 640px)').matches ? GUTTER + widthOf(columns[0]) : GUTTER;
    const left = GUTTER + columns.slice(0, c).reduce((n, x) => n + widthOf(x), 0);
    const right = left + widthOf(columns[c]);
    if (left - stuck < el.scrollLeft) el.scrollLeft = left - stuck;
    else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = Math.min(right - el.clientWidth + 8, left - stuck);
    // Only when the cell changes, so loading new data does not move the table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor?.row, cursor?.col]);

  const focus = useCallback(() => box.current?.focus({ preventScroll: true }), []);
  const go = useCallback((row: number, col: number, extend = false) => {
    const spot = {
      row: order[Math.max(0, Math.min(order.length - 1, row))]?.id,
      col: columns[Math.max(0, Math.min(columns.length - 1, col))]?.id,
    };
    if (!spot.row || !spot.col) return;
    setCursor(spot);
    if (!extend) setAnchor(spot);
  }, [columns, order]);

  const set = useCallback((spot: Spot, value: unknown) => actions.change([{ id: spot.row, values: { [spot.col]: value } }]), [actions]);

  const edit = useCallback(
    (spot: Spot, text?: string) => {
      const c = columns.find((x) => x.id === spot.col);
      const row = order.find((r) => r.id === spot.row);
      if (!c || !row) return;
      if (AUTOMATIC.includes(c.type)) {
        toast('StayIV fills in this column by itself.');
        return;
      }
      if (c.type === 'checkbox') set(spot, row.values[c.id] ? null : true);
      else if (c.type === 'rating') {
        if (text && /^[0-5]$/.test(text)) set(spot, Number(text) || null);
      } else setEditing({ ...spot, text });
    },
    [columns, order, set],
  );

  const finish = useCallback(
    (spot: Spot, text: string | null, move: 'down' | 'right' | 'left' | 'stay') => {
      const c = columns.find((x) => x.id === spot.col);
      if (text !== null && c) {
        const typed = typedValue(c, text);
        if ('error' in typed) {
          toast.error(typed.error);
          return;
        }
        set(spot, typed.value);
      }
      setEditing(null);
      const [r, col] = [rowAt.get(spot.row) ?? 0, colAt.get(spot.col) ?? 0];
      if (move === 'down') go(r + 1, col);
      if (move === 'right') go(r, col + 1);
      if (move === 'left') go(r, col - 1);
      focus();
    },
    [colAt, columns, focus, go, rowAt, set],
  );

  const inRange = () =>
    range
      ? { rows: order.slice(range.top, range.bottom + 1), cols: columns.slice(range.left, range.right + 1) }
      : { rows: [], cols: [] };
  const clear = () => {
    const { rows: rs, cols } = inRange();
    const free = cols.filter((c) => !AUTOMATIC.includes(c.type));
    if (rs.length > 1000) toast.error('Clear at most 1,000 rows at a time.');
    else if (rs.length && free.length)
      actions.change(rs.map((r) => ({ id: r.id, values: Object.fromEntries(free.map((c) => [c.id, null])) })));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editing || e.target !== box.current) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      actions.undo();
      return;
    }
    const r = cursor ? rowAt.get(cursor.row) : undefined;
    const c = cursor ? colAt.get(cursor.col) : undefined;
    if (!cursor || r === undefined || c === undefined) {
      if (e.key.startsWith('Arrow') || e.key === 'Enter') {
        e.preventDefault();
        go(0, 0);
      }
      return;
    }
    const step: Record<string, [number, number]> = {
      ArrowUp: [ctrl ? -1e6 : -1, 0],
      ArrowDown: [ctrl ? 1e6 : 1, 0],
      ArrowLeft: [0, ctrl ? -1e6 : -1],
      ArrowRight: [0, ctrl ? 1e6 : 1],
      PageUp: [-10, 0],
      PageDown: [10, 0],
      Home: [0, -1e6],
      End: [0, 1e6],
    };
    if (step[e.key]) {
      e.preventDefault();
      go(r + step[e.key][0], c + step[e.key][1], e.shiftKey);
    } else if (e.key === 'Tab') {
      // At either end Tab leaves the table, so the keyboard is never stuck in it.
      const next = r * columns.length + c + (e.shiftKey ? -1 : 1);
      if (next < 0 || next >= order.length * columns.length) return;
      e.preventDefault();
      go(Math.floor(next / columns.length), next % columns.length);
    } else if (e.key === 'Enter' && ctrl) {
      e.preventDefault();
      actions.open(cursor.row);
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      edit(cursor);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      clear();
    } else if (e.key === 'Escape') {
      setAnchor(cursor);
    } else if (ctrl && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setAnchor({ row: order[0].id, col: columns[0].id });
      setCursor({ row: order.at(-1)!.id, col: columns.at(-1)!.id });
    } else if (e.key.length === 1 && !ctrl && !e.altKey) {
      e.preventDefault();
      edit(cursor, e.key === ' ' ? undefined : e.key);
    }
  };

  const onCopy = (e: React.ClipboardEvent) => {
    if (editing || !range) return;
    const { rows: rs, cols } = inRange();
    e.preventDefault();
    e.clipboardData.setData('text/plain', toCells(rs.map((r) => cols.map((c) => textOf(r, c, tracker, true)))));
    if (e.type === 'cut') clear();
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (editing || !range) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    let cells = parseCells(text);
    const { rows: rs, cols } = inRange();
    // One copied cell fills everything that is marked.
    if (cells.length === 1 && cells[0].length === 1 && many) cells = rs.map(() => cols.map(() => cells[0][0]));
    if (cells.length > 1000) {
      toast.error('Paste at most 1,000 rows at a time, or import the file as a new tracker.');
      return;
    }
    const size = Math.max(...cells.map((r) => r.length));
    const into = columns.slice(range.left, range.left + size);
    if (size > into.length) toast.warning(`The last ${plural(size - into.length, 'column')} did not fit. Add columns first to paste them too.`);
    actions.paste(
      order.slice(range.top, range.top + cells.length).map((r) => r.id),
      into.map((c) => c.id),
      cells.map((r) => r.slice(0, into.length)),
    );
  };

  const press = useCallback(
    (spot: Spot, e: React.PointerEvent) => {
      if (e.button !== 0) return;
      if (e.pointerType === 'mouse') dragging.current = true;
      setCursor(spot);
      if (!e.shiftKey) setAnchor(spot);
    },
    [],
  );
  const over = useCallback((spot: Spot) => {
    if (dragging.current) setCursor(spot);
  }, []);
  const stopEditing = useCallback(() => {
    setEditing(null);
    requestAnimationFrame(focus);
  }, [focus]);

  const toggle = useCallback(
    (id: string) => actions.pick(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]),
    [actions, picked],
  );

  const first = Math.max(0, Math.floor(scroll.top / ROW) - SPARE);
  const last = Math.min(items.length, Math.ceil((scroll.top + scroll.height) / ROW) + SPARE);
  const allPicked = order.length > 0 && order.every((r) => picked.includes(r.id));

  return (
    <div
      ref={box}
      role="grid"
      tabIndex={0}
      aria-label={tracker.name}
      aria-rowcount={order.length + 1}
      aria-colcount={columns.length}
      aria-multiselectable="true"
      aria-activedescendant={cursor && rowAt.has(cursor.row) ? `cell-${cursor.row}-${cursor.col}` : undefined}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        setScroll((s) => (Math.floor(s.top / ROW) === Math.floor(top / ROW) ? s : { ...s, top }));
      }}
      onKeyDown={onKeyDown}
      onCopy={onCopy}
      onCut={onCopy}
      onPaste={onPaste}
      style={{ maxHeight: height }}
      className="relative overflow-auto overscroll-contain rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)] text-[15px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cc-teal)]"
    >
      <div style={{ width: total, minWidth: '100%' }}>
        <div role="row" className="sticky top-0 z-20 flex border-b border-[var(--cc-line)] bg-[var(--cc-card)]" style={{ height: HEAD }}>
          <div className="sticky left-0 z-10 flex shrink-0 items-center justify-center bg-[var(--cc-card)]" style={{ width: GUTTER }}>
            <input
              type="checkbox"
              aria-label="Mark all items"
              checked={allPicked}
              onChange={() => actions.pick(allPicked ? [] : order.map((r) => r.id))}
              className="h-4 w-4 accent-[var(--cc-teal)]"
            />
          </div>
          {columns.map((c, i) => (
            <HeadCell
              key={c.id}
              column={c}
              index={i}
              count={columns.length}
              width={width(c)}
              sort={sort?.id === c.id ? sort : null}
              grouped={groupColumn === c.id}
              actions={actions}
              onDrag={(w) => setDragWidth(w === null ? null : { id: c.id, width: w })}
            />
          ))}
          <button
            type="button"
            onClick={actions.addColumn}
            aria-label="Add a column"
            title="Add a column"
            className="flex w-14 shrink-0 items-center justify-center text-[var(--cc-mute)] hover:bg-[var(--cc-sky)] hover:text-[var(--cc-ink)]"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative" style={{ height: items.length * ROW }}>
          {items.slice(first, last).map((item, n) => {
            const top = (first + n) * ROW;
            if (item.kind === 'group') {
              const { group } = item;
              const shut = closed.includes(group.key);
              const c = columns.find((x) => x.id === groupColumn);
              return (
                <div
                  key={`g-${group.key}`}
                  className="absolute left-0 flex w-full items-center border-b border-[var(--cc-line)] bg-[var(--cc-sky)]"
                  style={{ top, height: ROW }}
                >
                  <div className="sticky left-0 flex items-center gap-2 px-2">
                    <button
                      type="button"
                      aria-expanded={!shut}
                      onClick={() => setClosed(shut ? closed.filter((k) => k !== group.key) : [...closed, group.key])}
                      className="inline-flex items-center gap-2 rounded-lg px-1.5 py-1 font-semibold hover:bg-[var(--cc-card)]"
                    >
                      {shut ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                      {group.color ? <Chip color={group.color}>{group.label}</Chip> : group.label}
                      <span className="font-normal text-[var(--cc-mute)]">{group.rows.length}</span>
                    </button>
                    {c && !AUTOMATIC.includes(c.type) ? (
                      <button
                        type="button"
                        aria-label={`Add an item to ${group.label}`}
                        title={`Add an item to ${group.label}`}
                        onClick={() => {
                          const value =
                            group.key === EMPTY ? null : c.type === 'checkbox' ? true : c.type === 'select' || c.type === 'home' ? group.key : group.key.split(',');
                          if (shut) setClosed(closed.filter((k) => k !== group.key));
                          actions.add(value === null ? {} : { [c.id]: value });
                        }}
                        className="rounded-lg p-1.5 hover:bg-[var(--cc-card)]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            }
            const { row } = item;
            const at = rowAt.get(row.id)!;
            const marked = range && at >= range.top && at <= range.bottom ? range : null;
            return (
              <GridRow
                key={row.id}
                tracker={tracker}
                row={row}
                index={at}
                top={top}
                dragWidth={dragWidth}
                from={marked ? marked.left : -1}
                to={marked ? marked.right : -1}
                active={cursor?.row === row.id ? cursor.col : null}
                editing={editing?.row === row.id ? editing : null}
                picked={picked.includes(row.id)}
                onPick={toggle}
                onPress={press}
                onOver={over}
                onEdit={edit}
                onFinish={finish}
                onStop={stopEditing}
                onSet={set}
                actions={actions}
              />
            );
          })}
        </div>

        <div role="row" className="sticky -bottom-px z-20 flex border-t border-[var(--cc-line)] bg-[var(--cc-card)]" style={{ height: HEAD }}>
          <div className="sticky left-0 z-10 flex shrink-0 items-center bg-[var(--cc-card)]" style={{ width: GUTTER + width(columns[0]) }}>
            <button
              type="button"
              onClick={() => actions.add()}
              className="inline-flex h-full items-center gap-2 px-3.5 font-semibold text-[var(--cc-num)] hover:bg-[var(--cc-sky)]"
            >
              <Plus className="h-5 w-5" aria-hidden="true" /> Add item
            </button>
            <span className="ml-auto truncate px-3 text-sm text-[var(--cc-mute)]">{plural(rows.length, 'item')}</span>
          </div>
          {columns.slice(1).map((c) => (
            <div key={c.id} className="flex shrink-0 items-center truncate px-3 text-sm text-[var(--cc-mute)]" style={{ width: width(c) }}>
              {c.type === 'number' ? <Sum column={c} rows={rows} /> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Sum({ column, rows }: { column: TrackerColumn; rows: TrackerRow[] }) {
  const numbers = rows.map((r) => r.values[column.id]).filter((n): n is number => typeof n === 'number');
  if (!numbers.length) return null;
  const sum = numbers.reduce((a, b) => a + b, 0);
  const average = column.format === 'percent';
  return (
    <span className="truncate">
      {average ? 'Average' : 'Total'}{' '}
      <strong className="text-[var(--cc-ink)]">
        {numberText(Math.round((average ? sum / numbers.length : sum) * 100) / 100, column.format)}
      </strong>
    </span>
  );
}

function HeadCell({
  column,
  index,
  count,
  width,
  sort,
  grouped,
  actions,
  onDrag,
}: {
  column: TrackerColumn;
  index: number;
  count: number;
  width: number;
  sort: View['sort'];
  grouped: boolean;
  actions: GridActions;
  onDrag: (width: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const from = useRef<{ x: number; width: number } | null>(null);
  const now = (e: React.PointerEvent) => Math.round(Math.max(80, Math.min(900, from.current!.width + e.clientX - from.current!.x)));
  const row = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-[var(--cc-sky)]';
  const act = (work: () => void) => () => {
    setOpen(false);
    work();
  };
  return (
    <div
      role="columnheader"
      aria-sort={sort ? (sort.down ? 'descending' : 'ascending') : undefined}
      className={cn('relative flex shrink-0 border-l border-[var(--cc-line)] bg-[var(--cc-card)]', index === 0 && 'z-10 sm:sticky')}
      style={{ width, ...(index === 0 && { left: GUTTER }) }}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-controls={undefined}
            className="flex min-w-0 flex-1 items-center gap-1.5 px-3 text-left font-semibold hover:bg-[var(--cc-sky)]"
          >
            <span className="truncate" title={column.name}>
              {column.name}
            </span>
            {column.type === 'date' && column.remind ? <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--cc-mute)]" aria-label="with reminders" /> : null}
            {sort ? sort.down ? <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
            <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-[var(--cc-mute)]" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className={cn(THEME, 'z-[70] w-60 rounded-2xl border-[var(--cc-line)] bg-[var(--cc-card)] p-2 text-[15px] text-[var(--cc-ink)]')}
        >
          <button type="button" className={row} onClick={act(() => actions.editColumn(column.id))}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit column
          </button>
          <button type="button" className={row} onClick={act(() => actions.sort(sort && !sort.down ? null : { id: column.id, down: false }))}>
            <ArrowDownAZ className="h-4 w-4" aria-hidden="true" /> {sort && !sort.down ? 'Stop sorting' : 'Sort first to last'}
          </button>
          <button type="button" className={row} onClick={act(() => actions.sort(sort?.down ? null : { id: column.id, down: true }))}>
            <ArrowUpAZ className="h-4 w-4" aria-hidden="true" /> {sort?.down ? 'Stop sorting' : 'Sort last to first'}
          </button>
          {CHOICE_TYPES.includes(column.type) ? (
            <button type="button" className={row} onClick={act(() => actions.group(grouped ? null : column.id))}>
              <GroupIcon className="h-4 w-4" aria-hidden="true" /> {grouped ? 'Stop grouping' : 'Group by this'}
            </button>
          ) : null}
          {index > 1 ? (
            <button type="button" className={row} onClick={act(() => actions.moveColumn(column.id, -1))}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Move left
            </button>
          ) : null}
          {index > 0 && index < count - 1 ? (
            <button type="button" className={row} onClick={act(() => actions.moveColumn(column.id, 1))}>
              <ArrowRight className="h-4 w-4" aria-hidden="true" /> Move right
            </button>
          ) : null}
          {index > 0 ? (
            <button type="button" className={cn(row, 'text-[var(--cc-hot)]')} onClick={act(() => actions.removeColumn(column.id))}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete column
            </button>
          ) : null}
        </PopoverContent>
      </Popover>
      <div
        aria-hidden="true"
        className="absolute -right-1 top-0 z-10 h-full w-2.5 cursor-col-resize touch-none hover:bg-[var(--cc-soft)]"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          from.current = { x: e.clientX, width };
        }}
        onPointerMove={(e) => from.current && onDrag(now(e))}
        onPointerCancel={() => {
          from.current = null;
          onDrag(null);
        }}
        onPointerUp={(e) => {
          if (!from.current) return;
          const next = now(e);
          const moved = next !== from.current.width;
          from.current = null;
          onDrag(null);
          if (moved) actions.resizeColumn(column.id, next);
        }}
      />
    </div>
  );
}

const GridRow = memo(function GridRow({
  tracker,
  row,
  index,
  top,
  dragWidth,
  from,
  to,
  active,
  editing,
  picked,
  onPick,
  onPress,
  onOver,
  onEdit,
  onFinish,
  onStop,
  onSet,
  actions,
}: {
  tracker: TrackerDetail;
  row: TrackerRow;
  index: number;
  top: number;
  dragWidth: { id: string; width: number } | null;
  from: number;
  to: number;
  active: string | null;
  editing: Editing | null;
  picked: boolean;
  onPick: (rowId: string) => void;
  onPress: (spot: Spot, e: React.PointerEvent) => void;
  onOver: (spot: Spot) => void;
  onEdit: (spot: Spot, text?: string) => void;
  onFinish: (spot: Spot, text: string | null, move: 'down' | 'right' | 'left' | 'stay') => void;
  onStop: () => void;
  onSet: (spot: Spot, value: unknown) => void;
  actions: GridActions;
}) {
  const name = textOf(row, tracker.columns[0], tracker) || 'Untitled';
  /** The cell was chosen already, so another click writes in it. */
  const again = useRef(false);
  const back = picked ? 'bg-[var(--cc-sky)]' : 'bg-[var(--cc-card)]';
  return (
    <div role="row" aria-rowindex={index + 2} className="absolute left-0 flex w-full border-b border-[var(--cc-line)]" style={{ top, height: ROW }}>
      <div className={cn('sticky left-0 z-10 flex shrink-0 items-center justify-center', back)} style={{ width: GUTTER }}>
        <input type="checkbox" aria-label={`Mark ${name}`} checked={picked} onChange={() => onPick(row.id)} className="h-4 w-4 accent-[var(--cc-teal)]" />
      </div>
      {tracker.columns.map((c, i) => {
        const spot = { row: row.id, col: c.id };
        const isActive = active === c.id;
        const isEditing = editing?.col === c.id;
        const lists = OPENS_LIST.includes(c.type);
        return (
          <div
            key={c.id}
            id={`cell-${row.id}-${c.id}`}
            role="gridcell"
            aria-selected={i >= from && i <= to}
            onPointerDown={(e) => {
              if (isEditing || !e.currentTarget.contains(e.target as Node)) return;
              again.current = isActive;
              onPress(spot, e);
            }}
            onPointerEnter={() => onOver(spot)}
            onClick={(e) => {
              if (isEditing || e.shiftKey || !e.currentTarget.contains(e.target as Node)) return;
              // One click is enough where there is nothing to type.
              if (lists || c.type === 'checkbox' || c.type === 'date' || again.current) onEdit(spot);
            }}
            className={cn(
              'relative flex shrink-0 cursor-default select-none items-center border-l border-[var(--cc-line)] px-3',
              back,
              i === 0 && 'z-10 font-medium sm:sticky',
              i >= from && i <= to && 'bg-[var(--cc-sky)]',
              isActive && 'shadow-[inset_0_0_0_2px_var(--cc-teal)]',
              isEditing && 'z-20',
            )}
            style={{ width: dragWidth?.id === c.id ? dragWidth.width : widthOf(c), ...(i === 0 && { left: GUTTER }) }}
          >
            {isActive && c.type === 'rating' ? (
              <StarInput value={row.values[c.id] as number | undefined} onChange={(n) => onSet(spot, n)} />
            ) : (
              <div className="flex min-w-0 flex-1 overflow-hidden">
                <CellView row={row} column={c} look={tracker} />
              </div>
            )}
            {i === 0 ? (
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Open ${name}`}
                title="Open: all fields and comments"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  actions.open(row.id);
                }}
                className="ml-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-sm text-[var(--cc-mute)] hover:bg-[var(--cc-sky)] hover:text-[var(--cc-ink)]"
              >
                {row.comments ? (
                  <>
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {row.comments}
                  </>
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ) : null}
            {isEditing && lists ? (
              <Popover open onOpenChange={(o) => !o && onStop()}>
                <PopoverTrigger asChild>
                  <span className="pointer-events-none absolute inset-0" />
                </PopoverTrigger>
                <ChoiceList
                  column={c}
                  look={tracker}
                  value={row.values[c.id]}
                  onChange={(v) => onSet(spot, v)}
                  onClose={onStop}
                  onCreate={(label) => actions.option(c.id, label)}
                />
              </Popover>
            ) : null}
            {isEditing && !lists ? (
              <CellInput
                column={c}
                start={editing.text ?? fieldText(row.values[c.id])}
                was={fieldText(row.values[c.id])}
                typed={editing.text !== undefined}
                onDone={(text, move) => onFinish(spot, text, move)}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
});

function CellInput({
  column,
  start,
  was,
  typed,
  onDone,
}: {
  column: TrackerColumn;
  start: string;
  was: string;
  typed: boolean;
  onDone: (text: string | null, move: 'down' | 'right' | 'left' | 'stay') => void;
}) {
  const isDate = column.type === 'date';
  // A date field cannot start with one typed digit.
  const [text, setText] = useState(isDate ? was : start);
  const done = useRef(false);
  const end = (value: string | null, move: 'down' | 'right' | 'left' | 'stay') => {
    if (done.current) return;
    done.current = true;
    onDone(value === was ? null : value, move);
    // Still here when the value was refused, so it can be corrected.
    setTimeout(() => {
      done.current = false;
    });
  };
  const shared = {
    autoFocus: true,
    value: text,
    'aria-label': column.name,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value),
    onBlur: () => end(text, 'stay'),
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent) => {
      e.stopPropagation();
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Escape') end(null, 'stay');
      else if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        end(text, 'down');
      } else if (e.key === 'Tab') {
        e.preventDefault();
        end(text, e.shiftKey ? 'left' : 'right');
      }
    },
    className:
      'absolute left-0 top-0 w-full select-text rounded-sm bg-[var(--cc-card)] shadow-[inset_0_0_0_2px_var(--cc-teal)] px-2.5 text-[var(--cc-ink)] outline-none dark:[color-scheme:dark]',
  };
  if (isDate) return <input type="date" {...shared} max="9999-12-31" style={{ height: ROW }} />;
  const long = column.type === 'text' && (text.length > 40 || text.includes('\n'));
  return (
    <textarea
      {...shared}
      inputMode={column.type === 'number' ? 'decimal' : column.type === 'phone' ? 'tel' : undefined}
      onFocus={(e) => {
        if (!typed) e.target.select();
        else e.target.setSelectionRange(text.length, text.length);
      }}
      rows={1}
      style={{ height: long ? 132 : ROW, minWidth: long ? 280 : undefined, paddingTop: 8, resize: 'none' }}
    />
  );
}

export function StarInput({ value, onChange }: { value?: number; onChange: (value: number | null) => void }) {
  return (
    <span className="flex" role="group" aria-label="Stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          tabIndex={-1}
          aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
          aria-pressed={value === n}
          onClick={(e) => {
            e.stopPropagation();
            onChange(value === n ? null : n);
          }}
          className="p-0.5"
        >
          <Star className={cn('h-5 w-5', n <= (value ?? 0) ? 'fill-amber-400 text-amber-500' : 'text-[var(--cc-bar)]')} aria-hidden="true" />
        </button>
      ))}
    </span>
  );
}
