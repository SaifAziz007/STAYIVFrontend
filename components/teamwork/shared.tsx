'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Drawer } from '@/components/ops/ui';
import { elapsed, Empty, Face, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { errorMessage } from '@/lib/ops-api';
import { teamworkApi, type Answer, type Subject, type WorkItem, type WorkNote } from '@/lib/teamwork-api';
import { cn } from '@/lib/utils';

export const inputClass =
  'w-full rounded-xl border border-[var(--cc-line)] bg-[var(--cc-card)] px-3 py-2.5 text-[15px] text-[var(--cc-ink)] placeholder:text-[var(--cc-mute)]';

/** Rendered on the body: a fixed drawer inside the blurred chat header would be clipped to it. */
export function WorkDrawer({
  title,
  subtitle,
  onClose,
  footer,
  width,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: string;
  children: ReactNode;
}) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    // Capture, so Escape closes this drawer and not the one underneath it too.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return createPortal(
    <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <Drawer open onClose={onClose} title={title} subtitle={subtitle} footer={footer} width={width}>
        {children}
      </Drawer>
    </div>,
    document.body,
  );
}

export function Labelled({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-sm text-[var(--cc-mute)]">{hint}</p> : null}
    </div>
  );
}

export const firstName = (name: string | null) => name?.split(' ')[0] ?? 'Someone';

export function answerLine(item: WorkItem): string {
  const who = item.answeredBy ?? 'They';
  if (item.status === 'approved') return `${who} approved`;
  if (item.status === 'conditional') return `${who} approved with a condition`;
  if (item.status === 'declined') return `${who} declined`;
  return `Waiting for ${item.to ?? 'an answer'}`;
}

/** Approve, approve with a condition, or decline. */
export function AnswerButtons({ item, onDone }: { item: WorkItem; onDone?: () => void }) {
  const [writing, setWriting] = useState<'conditional' | 'declined' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (answer: Answer) => {
    setBusy(true);
    try {
      await teamworkApi.answer(item.key, answer, note.trim() || undefined);
      toast.success(`${firstName(item.from)} has your answer`, {
        description: item.title,
        action: {
          label: 'Undo',
          onClick: () =>
            void teamworkApi.reopen(item.key).catch((e) => toast.error(errorMessage(e, 'It could not be undone.'))),
        },
      });
      onDone?.();
    } catch (e) {
      toast.error(errorMessage(e, 'Your answer was not saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (writing) {
    const id = `answer-${item.key}`;
    return (
      <div className="w-full">
        <label htmlFor={id} className="mb-1.5 block font-semibold">
          {writing === 'conditional' ? 'Yes, but only if' : 'Why not? (optional)'}
        </label>
        <textarea
          id={id}
          autoFocus
          rows={2}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={writing === 'conditional' ? 'For example: no more than $100, and only this once' : undefined}
          className={inputClass}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || (writing === 'conditional' && !note.trim())}
            onClick={() => void send(writing)}
            className={primaryButton}
          >
            {writing === 'conditional' ? 'Approve with this condition' : 'Decline'}
          </button>
          <button type="button" onClick={() => setWriting(null)} className={quietButton}>
            Back
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void send('approved')} className={primaryButton}>
        Approve
      </button>
      <button type="button" disabled={busy} onClick={() => setWriting('conditional')} className={quietButton}>
        With a condition
      </button>
      <button type="button" disabled={busy} onClick={() => setWriting('declined')} className={quietButton}>
        Decline
      </button>
    </div>
  );
}

export async function finish(item: WorkItem, message: string) {
  try {
    await teamworkApi.done(item.key);
    toast.success(message, {
      description: item.title,
      action: {
        label: 'Undo',
        onClick: () =>
          void teamworkApi.reopen(item.key).catch((e) => toast.error(errorMessage(e, 'It could not be undone.'))),
      },
    });
  } catch (e) {
    toast.error(errorMessage(e, 'That was not saved. Try again.'));
  }
}

export function Notes({ subject, notes, now, onSaved }: { subject: Subject; notes: WorkNote[]; now: number; onSaved: (notes: WorkNote[]) => void }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      onSaved(await teamworkApi.addNote({ ...subject, body: body.trim() }));
      setBody('');
    } catch (e) {
      toast.error(errorMessage(e, 'The note was not saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Notes">
      <h3 className="font-bold">Notes</h3>
      {notes.length === 0 ? <Empty>No notes yet.</Empty> : null}
      <ul className="mt-3 grid gap-4">
        {notes.map((n) => (
          <li key={n.id} className="flex gap-3">
            <Face name={n.author} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3">
                <strong>{n.author}</strong>
                <span className="shrink-0 text-sm text-[var(--cc-mute)]">{elapsed(n.at, now)}</span>
              </div>
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <label htmlFor="work-note" className="sr-only">
        Add a note
      </label>
      <textarea
        id="work-note"
        rows={2}
        maxLength={4000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write a note for the team. Guests never see it."
        className={cn(inputClass, 'mt-4')}
      />
      <button type="button" disabled={busy || !body.trim()} onClick={() => void save()} className={cn(quietButton, 'mt-2')}>
        Add note
      </button>
    </section>
  );
}
