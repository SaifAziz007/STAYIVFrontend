'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Empty, quietButton } from '@/components/dashboard/ui';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { useRestOfWindow } from '@/hooks/useRestOfWindow';
import { saveCsv, toCsv } from '@/lib/csv';
import { trackersApi, type TrackerColumn, type Values } from '@/lib/trackers-api';
import { CHOICE_TYPES, EMPTY, groupRows, matches, PLAIN_VIEW, readView, saveView, type Show, sorter, textOf, type View } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';
import { TrackerBoard } from './board';
import { ColumnDrawer } from './column-drawer';
import { type GridActions, TrackerGrid } from './grid';
import { RowDrawer } from './row-drawer';
import { TrackerSettingsDrawer } from './tracker-drawers';
import { useTracker } from './use-tracker';

const SHOW: { value: Show; label: string }[] = [
  { value: 'all', label: 'All items' },
  { value: 'open', label: 'Not finished' },
  { value: 'mine', label: 'Given to me' },
  { value: 'due', label: 'Overdue or due in 7 days' },
];

/** One tracker: its toolbar, and its items as a table or a board. */
export function TrackerView({
  id,
  me,
  rowId,
  showDue,
  onOpenRow,
  onTabsChanged,
  onGone,
}: {
  id: string;
  me: string | null;
  /** The item that is open, from the address of the page. */
  rowId: string | null;
  showDue: boolean;
  onOpenRow: (rowId: string | null) => void;
  onTabsChanged: () => void;
  onGone: () => void;
}) {
  const store = useTracker(id, me, onGone);
  const { tracker, error, saving, load, save, change, addRow, removeRows, paste, undoLast } = store;
  const [view, setViewState] = useState<View>(() => (showDue ? { ...readView(id), show: 'due' } : readView(id)));
  const [query, setQuery] = useState('');
  const [filtering, setFiltering] = useState(() => Object.values(view.filters).some((f) => f.length));
  const [picked, setPicked] = useState<string[]>([]);
  /** Items added since the view last changed stay in sight, also when a filter would hide them. */
  const [fresh, setFresh] = useState<string[]>([]);
  const [start, setStart] = useState<{ id: string } | null>(null);
  const [column, setColumn] = useState<TrackerColumn | 'new' | null>(null);
  const [settings, setSettings] = useState(false);
  const { ref, height } = useRestOfWindow(380);

  const setView = useCallback(
    (patch: Partial<View>) => {
      setViewState((v) => {
        const next = { ...v, ...patch };
        saveView(id, next);
        return next;
      });
      setFresh([]);
    },
    [id],
  );
  const search = (text: string) => {
    setQuery(text);
    setFresh([]);
  };

  const rows = useMemo(() => {
    if (!tracker) return [];
    const shown = tracker.rows.filter((r) => !fresh.includes(r.id) && matches(r, view, query, tracker, me));
    if (view.sort) shown.sort(sorter(tracker, view.sort));
    return [...shown, ...tracker.rows.filter((r) => fresh.includes(r.id))];
  }, [fresh, me, query, tracker, view]);
  const groupColumn = tracker?.columns.find((c) => c.id === view.group && CHOICE_TYPES.includes(c.type)) ?? null;
  const groups = useMemo(() => (tracker && groupColumn ? groupRows(rows, groupColumn, tracker) : null), [groupColumn, rows, tracker]);

  const filters = view.filters;
  const columns = tracker?.columns;
  const add = useCallback(
    async (values: Values = {}, open = false) => {
      // A new item in a filtered table belongs there, so it takes over the chosen values.
      const given: Values = { ...values };
      for (const c of columns ?? []) {
        const only = filters[c.id];
        if (given[c.id] !== undefined || only?.length !== 1 || only[0] === EMPTY) continue;
        if (c.type === 'select' || c.type === 'home') given[c.id] = only[0];
        if (c.type === 'tags' || c.type === 'people') given[c.id] = only;
        if (c.type === 'checkbox') given[c.id] = true;
      }
      const made = await addRow(given);
      if (!made) return;
      setFresh((f) => [...f, made]);
      if (open) onOpenRow(made);
      else setStart({ id: made });
    },
    [addRow, columns, filters, onOpenRow],
  );

  const option = useCallback(
    async (columnId: string, label: string) => (await save(() => trackersApi.addOption(id, columnId, label), 'The choice was not added.'))?.id ?? null,
    [id, save],
  );
  const latest = useRef(columns);
  useEffect(() => {
    latest.current = columns;
  });
  const actions = useMemo<GridActions>(
    () => ({
      change,
      paste: (rowIds, columnIds, cells) => void paste(rowIds, columnIds, cells),
      undo: undoLast,
      open: onOpenRow,
      add: (values) => void add(values),
      option,
      editColumn: (columnId) => setColumn(latest.current?.find((c) => c.id === columnId) ?? null),
      addColumn: () => setColumn('new'),
      moveColumn: (columnId, by) => {
        const ids = (latest.current ?? []).map((c) => c.id);
        const at = ids.indexOf(columnId);
        [ids[at], ids[at + by]] = [ids[at + by], ids[at]];
        void save(() => trackersApi.orderColumns(id, ids));
      },
      resizeColumn: (columnId, width) => void save(() => trackersApi.changeColumn(id, columnId, { width })),
      removeColumn: (columnId) => {
        const name = latest.current?.find((c) => c.id === columnId)?.name;
        void save(() => trackersApi.removeColumn(id, columnId)).then((done) => {
          if (done)
            toast.success(`Deleted the column ${name}`, {
              action: { label: 'Undo', onClick: () => void save(() => trackersApi.restoreColumn(id, columnId)) },
            });
        });
      },
      sort: (sort) => setView({ sort }),
      group: (group) => setView({ group }),
      pick: setPicked,
    }),
    [add, change, id, onOpenRow, option, paste, save, setView, undoLast],
  );

  if (error)
    return (
      <div>
        <Empty>{error}</Empty>
        <button type="button" className={cn(quietButton, 'mt-3')} onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  if (!tracker) return <Empty>Loading the tracker…</Empty>;

  const filterable = tracker.columns.filter((c) => [...CHOICE_TYPES, 'created_by', 'updated_by'].includes(c.type));
  const active = filterable.filter((c) => view.filters[c.id]?.length);
  const selects = tracker.columns.filter((c) => c.type === 'select');
  const board = selects.find((c) => c.id === view.board) ?? selects.find((c) => c.options?.some((o) => o.done)) ?? selects[0];
  const onBoard = view.layout === 'board' && !!board;
  const open = rowId ? tracker.rows.find((r) => r.id === rowId) : undefined;
  const marked = picked.filter((p) => tracker.rows.some((r) => r.id === p));
  const changed = view.show !== 'all' || active.length > 0 || !!query;
  const choices = (c: TrackerColumn) => {
    const empty = { value: EMPTY, label: c.type === 'checkbox' ? 'Not ticked' : 'Empty' };
    if (c.type === 'checkbox') return [{ value: 'yes', label: 'Ticked' }, empty];
    if (c.type === 'home') return [...tracker.homes.map((h) => ({ value: h.id, label: h.name })), empty];
    if (c.type === 'select' || c.type === 'tags') return [...(c.options ?? []).map((o) => ({ value: o.id, label: o.label })), empty];
    const used = new Set(tracker.rows.flatMap((r) => (r.values[c.id] as string[] | undefined) ?? []));
    const people = tracker.people.filter((p) => p.access || used.has(p.id)).map((p) => ({ value: p.id, label: p.name }));
    return c.type === 'people' ? [...people, empty] : people;
  };
  const exportFile = () =>
    saveCsv(
      `${tracker.name.replace(/[^\w -]+/g, '').trim() || 'tracker'}.csv`,
      toCsv(
        tracker.columns.map((c) => c.name),
        rows.map((r) => tracker.columns.map((c) => (c.type === 'number' ? (r.values[c.id] as number | undefined) : textOf(r, c, tracker, true)))),
      ),
    );
  const pill = 'inline-flex h-10 items-center rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 hover:bg-[var(--cc-sky)]';

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Layout" className="inline-flex h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] p-1">
          {(['table', 'board'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={(l === 'board') === onBoard}
              onClick={() => {
                if (l === 'board' && !board) toast('The board needs a One choice column, such as Status. Add one first.');
                else setView({ layout: l });
              }}
              className={cn('rounded-full px-3.5', (l === 'board') === onBoard && 'bg-[var(--cc-deep)] font-semibold text-white')}
            >
              {l === 'table' ? 'Table' : 'Board'}
            </button>
          ))}
        </div>
        <SearchBox value={query} onChange={search} placeholder="Search this tracker" className="w-52" />
        <Picker label="Show" any={null} choices={SHOW} selected={[view.show]} onChange={([show]) => setView({ show: show as Show })} />
        {filterable.length ? (
          <button type="button" aria-expanded={filtering} onClick={() => setFiltering(!filtering)} className={cn(pill, active.length && 'bg-[var(--cc-sky)] font-semibold')}>
            Filters{active.length ? `: ${active.length}` : ''}
          </button>
        ) : null}
        {onBoard && selects.length > 1 ? (
          <Picker label="Lanes" any={null} choices={selects.map((c) => ({ value: c.id, label: c.name }))} selected={[board.id]} onChange={([b]) => setView({ board: b })} />
        ) : null}
        {changed ? (
          <button
            type="button"
            className="h-10 px-2 font-semibold text-[var(--cc-num)] underline"
            onClick={() => {
              search('');
              setView({ show: PLAIN_VIEW.show, filters: {} });
            }}
          >
            Show everything
          </button>
        ) : null}
        <span className="ml-auto flex items-center gap-2">
          <span role="status" className="text-sm text-[var(--cc-mute)]">
            {saving ? 'Saving…' : ''}
          </span>
          <button type="button" onClick={exportFile} className={pill}>
            Export
          </button>
          {tracker.canManage ? (
            <button type="button" onClick={() => setSettings(true)} className={pill}>
              Settings
            </button>
          ) : null}
        </span>
      </div>
      {filtering && filterable.length ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {filterable.map((c) => (
            <Picker
              key={c.id}
              label={c.name}
              multiple
              choices={choices(c)}
              selected={view.filters[c.id] ?? []}
              onChange={(values) => setView({ filters: { ...view.filters, [c.id]: values } })}
            />
          ))}
        </div>
      ) : null}
      {marked.length && !onBoard ? (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-[var(--cc-sky)] px-4 py-2">
          <strong>{marked.length} marked</strong>
          <button
            type="button"
            className="font-semibold text-[var(--cc-hot)] underline"
            onClick={() => {
              removeRows(marked);
              setPicked([]);
            }}
          >
            Delete
          </button>
          <button type="button" className="underline" onClick={() => setPicked([])}>
            Clear marks
          </button>
        </div>
      ) : null}

      <div ref={ref}>
        {onBoard ? (
          <TrackerBoard
            tracker={tracker}
            rows={rows}
            column={board}
            height={height}
            onMove={(row, value) => change([{ id: row, values: { [board.id]: value } }])}
            onOpen={onOpenRow}
            onAdd={(value) => void add(value ? { [board.id]: value } : {}, true)}
          />
        ) : (
          <TrackerGrid
            tracker={tracker}
            rows={rows}
            groups={groups}
            groupColumn={groupColumn?.id ?? null}
            sort={view.sort}
            picked={marked}
            start={start}
            height={height}
            actions={actions}
          />
        )}
        {!rows.length && tracker.rows.length && !onBoard ? <Empty>Nothing matches. Choose “Show everything” to see all items.</Empty> : null}
      </div>

      {open ? (
        <RowDrawer
          tracker={tracker}
          row={open}
          onClose={() => onOpenRow(null)}
          onChange={(columnId, value) => change([{ id: open.id, values: { [columnId]: value } }])}
          onOption={option}
          onDelete={() => {
            onOpenRow(null);
            removeRows([open.id]);
          }}
        />
      ) : null}
      {column ? (
        <ColumnDrawer
          tracker={tracker}
          column={column === 'new' ? null : column}
          onClose={() => setColumn(null)}
          onSave={async (work) => {
            await work();
            await load();
          }}
        />
      ) : null}
      {settings ? (
        <TrackerSettingsDrawer
          tracker={tracker}
          onClose={() => setSettings(false)}
          onSave={async (next) => {
            const done = await save(() => trackersApi.settings(id, next));
            if (done) onTabsChanged();
            return !!done;
          }}
          onDelete={async () => {
            if (!(await save(() => trackersApi.remove(id)))) return;
            toast.success(`Deleted ${tracker.name}`, {
              duration: 10_000,
              action: { label: 'Undo', onClick: () => void trackersApi.restore(id).then(onTabsChanged) },
            });
          }}
        />
      ) : null}
    </div>
  );
}
