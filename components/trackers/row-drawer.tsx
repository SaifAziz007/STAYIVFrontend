'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Link2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, Face, primaryButton } from '@/components/dashboard/ui';
import { inputClass, WorkDrawer } from '@/components/teamwork/shared';
import { Popover, PopoverTrigger } from '@/components/ui/popover';
import { errorMessage } from '@/lib/ops-api';
import { trackersApi, type TrackerColumn, type TrackerComment, type TrackerDetail, type TrackerRow } from '@/lib/trackers-api';
import { AUTOMATIC, titleOf } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';
import { CellView, ChoiceList, fieldText, typedValue } from './cells';
import { StarInput } from './grid';

/** Everything about one item: its fields and what people said about it. */
export function RowDrawer({
  tracker,
  row,
  onClose,
  onChange,
  onOption,
  onDelete,
}: {
  tracker: TrackerDetail;
  row: TrackerRow;
  onClose: () => void;
  onChange: (columnId: string, value: unknown) => void;
  onOption: (columnId: string, label: string) => Promise<string | null>;
  onDelete: () => void;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/trackers?id=${tracker.id}&row=${row.id}`);
      toast.success('Link copied');
    } catch {
      toast.error('The link could not be copied.');
    }
  };
  const icon = 'inline-flex h-10 items-center gap-2 rounded-full px-3 font-semibold hover:bg-[var(--cc-sky)]';
  return (
    <WorkDrawer
      title={titleOf(row, tracker)}
      subtitle={tracker.name}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <button type="button" onClick={onDelete} className={cn(icon, 'mr-auto text-[var(--cc-hot)]')}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
          <button type="button" onClick={() => void copy()} className={icon}>
            <Link2 className="h-4 w-4" aria-hidden="true" /> Copy link
          </button>
        </>
      }
    >
      <dl className="grid gap-4">
        {tracker.columns.map((c) => (
          <div key={c.id} className="grid gap-1 sm:grid-cols-[150px_1fr] sm:items-start sm:gap-3">
            <dt id={`field-${c.id}`} className="break-words text-[var(--cc-mute)] sm:pt-2.5">
              {c.name}
            </dt>
            <dd className="min-w-0">
              <Field tracker={tracker} row={row} column={c} onChange={(v) => onChange(c.id, v)} onOption={(label) => onOption(c.id, label)} />
            </dd>
          </div>
        ))}
      </dl>
      <Comments key={row.id} trackerId={tracker.id} rowId={row.id} count={row.comments} />
    </WorkDrawer>
  );
}

function Field({
  tracker,
  row,
  column,
  onChange,
  onOption,
}: {
  tracker: TrackerDetail;
  row: TrackerRow;
  column: TrackerColumn;
  onChange: (value: unknown) => void;
  onOption: (label: string) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const value = row.values[column.id];
  const labelled = { 'aria-labelledby': `field-${column.id}` };
  if (AUTOMATIC.includes(column.type))
    return (
      <div className="flex min-h-11 items-center">
        <CellView row={row} column={column} look={tracker} wrap />
      </div>
    );
  if (column.type === 'checkbox')
    return (
      <div className="flex min-h-11 items-center">
        <input type="checkbox" {...labelled} checked={!!value} onChange={(e) => onChange(e.target.checked || null)} className="h-5 w-5 accent-[var(--cc-teal)]" />
      </div>
    );
  if (column.type === 'rating')
    return (
      <div className="flex min-h-11 items-center">
        <StarInput value={value as number | undefined} onChange={onChange} />
      </div>
    );
  if (['select', 'tags', 'people', 'home'].includes(column.type))
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" {...labelled} aria-controls={undefined} className={cn(inputClass, 'flex min-h-11 items-center gap-2 text-left')}>
            <span className="min-w-0 flex-1">
              {value ? <CellView row={row} column={column} look={tracker} wrap /> : <span className="text-[var(--cc-mute)]">Choose</span>}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <ChoiceList column={column} look={tracker} value={value} onChange={onChange} onClose={() => setOpen(false)} onCreate={onOption} />
      </Popover>
    );
  return <TextField key={fieldText(value)} column={column} start={fieldText(value)} onChange={onChange} />;
}

function TextField({ column, start, onChange }: { column: TrackerColumn; start: string; onChange: (value: unknown) => void }) {
  const [text, setText] = useState(start);
  const shared = {
    value: text,
    'aria-labelledby': `field-${column.id}`,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value),
    onBlur: () => {
      if (text === start) return;
      const typed = typedValue(column, text);
      if ('error' in typed) toast.error(typed.error);
      else onChange(typed.value);
    },
    className: cn(inputClass, 'dark:[color-scheme:dark]'),
  };
  if (column.type === 'text') return <textarea {...shared} rows={Math.min(8, Math.max(1, Math.ceil(text.length / 45), text.split('\n').length))} />;
  return (
    <input
      {...shared}
      type={column.type === 'date' ? 'date' : 'text'}
      inputMode={column.type === 'number' ? 'decimal' : undefined}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

function Comments({ trackerId, rowId, count }: { trackerId: string; rowId: string; count: number }) {
  const [list, setList] = useState<TrackerComment[] | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `count` changes when somebody else comments while this is open.
  useEffect(() => {
    let old = false;
    trackersApi
      .comments(trackerId, rowId)
      .then((all) => {
        if (old) return;
        setList(all);
        setError(null);
      })
      .catch((e) => !old && setError(errorMessage(e, 'The comments did not load.')));
    return () => {
      old = true;
    };
  }, [trackerId, rowId, count]);

  const run = async (work: () => Promise<TrackerComment[]>, after?: () => void) => {
    setBusy(true);
    try {
      setList(await work());
      after?.();
    } catch (e) {
      toast.error(errorMessage(e, 'This was not saved.'));
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    if (body.trim() && !busy) void run(() => trackersApi.comment(trackerId, rowId, body.trim()), () => setBody(''));
  };

  return (
    <section aria-label="Comments" className="border-t border-[var(--cc-line)] pt-5">
      <h3 className="text-base font-bold">Comments</h3>
      {error ? <p className="mt-3 text-[var(--cc-hot)]">{error}</p> : null}
      {list?.length === 0 ? <Empty>No comments yet.</Empty> : null}
      <ul className="mt-4 space-y-4">
        {list?.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Face name={c.author} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <strong>{c.author}</strong>
                <span className="text-sm text-[var(--cc-mute)]">
                  {new Date(c.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </span>
                {c.mine ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => trackersApi.removeComment(trackerId, rowId, c.id))}
                    className="ml-auto text-sm text-[var(--cc-mute)] underline"
                  >
                    Delete
                  </button>
                ) : null}
              </p>
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <textarea
        value={body}
        rows={2}
        maxLength={4000}
        aria-label="Write a comment"
        placeholder="Write a comment. The people on this item are notified."
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            send();
          }
        }}
        className={cn(inputClass, 'mt-4')}
      />
      <button type="button" disabled={busy || !body.trim()} onClick={send} className={cn(primaryButton, 'mt-2')}>
        Comment
      </button>
    </section>
  );
}
