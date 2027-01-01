'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { dashboardApi, type Deadline, type DeadlineKind } from '@/lib/dashboard-api';
import { daysBetween, Empty, formatDay, Panel, plural, primaryButton, quietButton, rowClass } from './ui';

const KINDS: Record<DeadlineKind, string> = {
  claim: 'Claim',
  owner_statement: 'Owner statement',
  permit: 'Permit',
  other: 'Other',
};

function dueText(days: number): string {
  if (days < 0) return `${plural(-days, 'day')} late`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

const field =
  'h-11 w-full rounded-lg border border-[var(--cc-line)] bg-transparent px-3 text-[15px] text-[var(--cc-ink)] dark:[color-scheme:dark]';

export function DeadlinesPanel({
  deadlines,
  today,
  onChange,
}: {
  deadlines: Deadline[];
  today: string;
  onChange: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<DeadlineKind>('claim');
  const [dueDate, setDueDate] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setBusy(true);
    try {
      await dashboardApi.addDeadline({ title: title.trim(), kind, dueDate });
      setTitle('');
      setDueDate('');
      setAdding(false);
      await onChange();
    } catch {
      toast.error('The deadline was not saved. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (d: Deadline, status: 'open' | 'done') => {
    try {
      await dashboardApi.setDeadline(d.id, status);
      await onChange();
      if (status === 'done') {
        toast.success(`Done: ${d.title}`, {
          action: { label: 'Undo', onClick: () => void setStatus(d, 'open') },
        });
      }
    } catch {
      toast.error('The deadline was not updated. Try again.');
    }
  };

  return (
    <Panel title="Upcoming deadlines" note={deadlines.length ? `${deadlines.length} open` : undefined}>
      {deadlines.length === 0 && !adding ? (
        <Empty>Nothing due. Claims, owner statements and agreements show up here by themselves. Add permits and anything else by hand.</Empty>
      ) : (
        <ul className="mt-3 max-h-80 overflow-y-auto">
          {deadlines.map((d) => {
            const days = daysBetween(today, d.dueDate);
            return (
              <li key={d.id} className={`${rowClass} flex items-center gap-3`}>
                <div className="min-w-0 flex-1">
                  <div className="break-words font-semibold">{d.title}</div>
                  <div className="text-[var(--cc-mute)]">
                    {d.kind === 'contract' ? 'Owner agreement' : (KINDS[d.kind] ?? 'Other')}, {formatDay(d.dueDate)}
                  </div>
                </div>
                <span className={`shrink-0 font-semibold ${days <= 1 ? 'text-[var(--cc-hot)]' : ''}`}>{dueText(days)}</span>
                {d.link ? (
                  <Link href={d.link} aria-label={`Open: ${d.title}`} className={`${quietButton} shrink-0 px-4`}>Open</Link>
                ) : (
                <button
                  type="button"
                  onClick={() => void setStatus(d, 'done')}
                  aria-label={`Mark done: ${d.title}`}
                  title="Mark done"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--cc-line)] hover:bg-[var(--cc-sky)]"
                >
                  <Check className="h-5 w-5" />
                </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {adding ? (
        <form onSubmit={submit} className="mt-3 grid gap-3 border-t border-[var(--cc-line)] pt-4">
          <label className="grid gap-1 text-sm text-[var(--cc-mute)]">
            What is due
            <input id="deadline-title" autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm text-[var(--cc-mute)]">
              Type
              <select id="deadline-kind" value={kind} onChange={(e) => setKind(e.target.value as DeadlineKind)} className={`${field} dark:bg-[var(--cc-card)]`}>
                {Object.entries(KINDS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm text-[var(--cc-mute)]">
              Due date
              <input id="deadline-date" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? 'Saving' : 'Save deadline'}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="h-11 rounded-full px-4 font-semibold">Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${quietButton} mt-4 gap-2 self-start`}>
          <Plus className="h-4 w-4" /> Add deadline
        </button>
      )}
    </Panel>
  );
}
