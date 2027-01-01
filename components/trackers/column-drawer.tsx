'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { errorMessage } from '@/lib/ops-api';
import { trackersApi, type ColumnChange, type ColumnType, type TrackerColumn, type TrackerDetail, type TrackerOption } from '@/lib/trackers-api';
import { TYPES } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';
import { CHIP } from './cells';

const BEFORE = [
  { days: 30, label: '30 days before' },
  { days: 14, label: '14 days before' },
  { days: 7, label: '7 days before' },
  { days: 3, label: '3 days before' },
  { days: 2, label: '2 days before' },
  { days: 1, label: '1 day before' },
  { days: 0, label: 'On the day' },
];
const COLORS = Object.keys(CHIP);
const newId = () => Math.random().toString(36).slice(2, 10);
const check = 'flex items-center gap-2.5';
const box = 'h-4 w-4 shrink-0 accent-[var(--cc-teal)]';

/** Adds a column, or changes its name, type, choices and reminders. */
export function ColumnDrawer({
  tracker,
  column,
  onClose,
  onSave,
}: {
  tracker: TrackerDetail;
  /** null for a new one. */
  column: TrackerColumn | null;
  onClose: () => void;
  /** Resolves when the tracker was loaded again. Throws when it was not saved. */
  onSave: (work: () => Promise<TrackerColumn>) => Promise<void>;
}) {
  const isFirst = column?.id === tracker.columns[0].id;
  const [name, setName] = useState(column?.name ?? '');
  const [type, setType] = useState<ColumnType>(column?.type ?? 'text');
  const [options, setOptions] = useState<TrackerOption[]>(column?.options ?? []);
  const [format, setFormat] = useState(column?.format ?? 'plain');
  const [show, setShow] = useState(column?.show ?? 'date');
  const [remind, setRemind] = useState(column?.type === 'date' ? (column.remind ?? null) : { before: [1, 0], overdue: true });
  const [notify, setNotify] = useState(column?.notify !== false);
  const [done, setDone] = useState(!!column?.done);
  const [lost, setLost] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const choices = type === 'select' || type === 'tags';
  const hint = TYPES.find((t) => t.type === type)?.hint;

  const change = (id: string, patch: Partial<TrackerOption>) =>
    setOptions((all) => all.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const swap = (i: number, by: number) =>
    setOptions((all) => {
      const next = [...all];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const addOption = () =>
    setOptions((all) => [...all, { id: newId(), label: '', color: COLORS[(all.length + 1) % COLORS.length] }]);

  const save = async (force = false) => {
    if (!name.trim()) {
      toast.error('Give the column a name.');
      return;
    }
    const body: ColumnChange = { name: name.trim(), type, ...(force && { force: true }) };
    if (choices) body.options = options.filter((o) => o.label.trim()).map((o) => ({ ...o, label: o.label.trim(), done: type === 'select' && !!o.done }));
    if (type === 'number') body.format = format;
    if (['date', 'created_at', 'updated_at'].includes(type)) body.show = show;
    if (type === 'date') body.remind = remind && (remind.before.length || remind.overdue) ? remind : null;
    if (type === 'people') body.notify = notify;
    if (type === 'checkbox') body.done = done;
    setBusy(true);
    try {
      await onSave(() => (column ? trackersApi.changeColumn(tracker.id, column.id, body) : trackersApi.addColumn(tracker.id, body)));
      onClose();
    } catch (e) {
      const reply = (e as { response?: { data?: { code?: string; message?: string } } }).response?.data;
      if (reply?.code === 'VALUES_LOST') setLost(reply.message ?? 'Some values do not fit the new type.');
      else toast.error(errorMessage(e, 'The column was not saved.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkDrawer
      title={column ? 'Edit column' : 'New column'}
      subtitle={tracker.name}
      onClose={onClose}
      width="max-w-lg"
      footer={
        lost ? (
          <>
            <p className="mr-auto basis-full">{lost}.</p>
            <button type="button" className={quietButton} onClick={() => setLost(null)}>
              Go back
            </button>
            <button type="button" className={cn(primaryButton, 'bg-[var(--cc-hot)] dark:text-[#10242a]')} disabled={busy} onClick={() => void save(true)}>
              Change the type anyway
            </button>
          </>
        ) : (
          <>
            <button type="button" className={quietButton} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className={primaryButton} disabled={busy} onClick={() => void save()}>
              {busy ? 'Saving…' : column ? 'Save column' : 'Add column'}
            </button>
          </>
        )
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="space-y-5"
      >
        <Labelled id="column-name" label="Name">
          <input id="column-name" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Labelled>
        <Labelled id="column-type" label="Type" hint={isFirst ? 'The first column names the item, so it always holds text.' : hint}>
          <select
            id="column-type"
            disabled={isFirst}
            value={type}
            onChange={(e) => {
              setType(e.target.value as ColumnType);
              setLost(null);
            }}
            className={inputClass}
          >
            {TYPES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.name}
              </option>
            ))}
          </select>
        </Labelled>

        {choices ? (
          <fieldset>
            <legend className="mb-1.5 font-semibold">Choices</legend>
            {type === 'select' ? (
              <p className="mb-2 text-sm text-[var(--cc-mute)]">
                Tick Finished for choices such as Done. Nobody is reminded of an item that is finished.
              </p>
            ) : null}
            <ul className="space-y-2">
              {options.map((o, i) => (
                <li key={o.id} className="flex items-center gap-1.5">
                  <span className={cn('relative h-9 w-9 shrink-0 rounded-lg', CHIP[o.color])}>
                    <select
                      aria-label={`Colour of ${o.label || 'the new choice'}`}
                      value={o.color}
                      onChange={(e) => change(o.id, { color: e.target.value })}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    >
                      {COLORS.map((c) => (
                        <option key={c} value={c}>
                          {c[0].toUpperCase() + c.slice(1)}
                        </option>
                      ))}
                    </select>
                    <span aria-hidden="true" className="pointer-events-none flex h-full items-center justify-center font-semibold">
                      A
                    </span>
                  </span>
                  <input
                    value={o.label}
                    maxLength={60}
                    autoFocus={!o.label && i === options.length - 1}
                    aria-label={`Choice ${i + 1}`}
                    onChange={(e) => change(o.id, { label: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      e.preventDefault();
                      if (o.label.trim() && i === options.length - 1) addOption();
                    }}
                    className={cn(inputClass, 'min-w-0 py-1.5')}
                  />
                  {type === 'select' ? (
                    <label className="flex shrink-0 items-center gap-1.5 text-sm">
                      <input type="checkbox" checked={!!o.done} onChange={(e) => change(o.id, { done: e.target.checked })} className={box} />
                      Finished
                    </label>
                  ) : null}
                  <button type="button" disabled={!i} onClick={() => swap(i, -1)} aria-label={`Move ${o.label} up`} className="p-1 disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" disabled={i === options.length - 1} onClick={() => swap(i, 1)} aria-label={`Move ${o.label} down`} className="p-1 disabled:opacity-30">
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => setOptions(options.filter((x) => x.id !== o.id))} aria-label={`Remove ${o.label}`} className="p-1">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={addOption} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[var(--cc-num)]">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add a choice
            </button>
          </fieldset>
        ) : null}

        {type === 'number' ? (
          <Labelled id="column-format" label="Show as">
            <select id="column-format" value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className={inputClass}>
              <option value="plain">Number (1,250)</option>
              <option value="usd">US dollars ($1,250.00)</option>
              <option value="percent">Percentage (12%)</option>
            </select>
          </Labelled>
        ) : null}

        {['date', 'created_at', 'updated_at'].includes(type) ? (
          <Labelled id="column-show" label="Show as">
            <select id="column-show" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className={inputClass}>
              <option value="date">Date (Sep 14, 2026)</option>
              <option value="ago">Time passed (3 months ago)</option>
            </select>
          </Labelled>
        ) : null}

        {type === 'date' ? (
          <fieldset className="space-y-2.5">
            <legend className="mb-1.5 font-semibold">Reminders</legend>
            <label className={check}>
              <input type="checkbox" checked={!!remind} onChange={(e) => setRemind(e.target.checked ? { before: [1, 0], overdue: true } : null)} className={box} />
              This is a deadline. Remind people of it.
            </label>
            {remind ? (
              <div className="ml-7 space-y-2">
                {BEFORE.map((b) => (
                  <label key={b.days} className={check}>
                    <input
                      type="checkbox"
                      checked={remind.before.includes(b.days)}
                      onChange={(e) =>
                        setRemind({ ...remind, before: e.target.checked ? [...remind.before, b.days] : remind.before.filter((d) => d !== b.days) })
                      }
                      className={box}
                    />
                    {b.label}
                  </label>
                ))}
                <label className={check}>
                  <input type="checkbox" checked={remind.overdue} onChange={(e) => setRemind({ ...remind, overdue: e.target.checked })} className={box} />
                  Every day while it is overdue
                </label>
                <p className="text-sm text-[var(--cc-mute)]">
                  Reminders go to the people on the item. An item without people goes to the person who made the tracker.
                </p>
              </div>
            ) : null}
          </fieldset>
        ) : null}

        {type === 'people' ? (
          <label className={check}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className={box} />
            Notify the people in this column about their items
          </label>
        ) : null}
        {type === 'checkbox' ? (
          <label className={check}>
            <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className={box} />
            A tick means the item is finished
          </label>
        ) : null}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </WorkDrawer>
  );
}
