'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { HelpCircle, StickyNote, UserPlus } from 'lucide-react';
import { THEME } from '@/components/dashboard/ui';
import { authApi } from '@/lib/auth';
import { errorMessage } from '@/lib/ops-api';
import { onWorkChange, teamworkApi, type SubjectState, type SubjectType } from '@/lib/teamwork-api';
import { cn } from '@/lib/utils';
import { AskDrawer, AssignDrawer } from './forms';
import { ItemDrawer } from './item-drawer';
import { answerLine, finish, Notes, WorkDrawer } from './shared';

const button =
  'inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-3.5 text-sm font-semibold hover:bg-[var(--cc-sky)]';

/**
 * Assign, ask for approval and notes, for any chat or record. In a long list
 * pass `lazy`, so each row only loads its state once someone uses it.
 */
export function WorkBar({
  type,
  id,
  about,
  lazy = false,
  className,
  onChange,
  extra,
}: {
  type: SubjectType;
  id: string;
  about?: string;
  lazy?: boolean;
  className?: string;
  onChange?: () => void;
  /** More buttons in the same row. */
  extra?: ReactNode;
}) {
  const [state, setState] = useState<SubjectState | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [active, setActive] = useState(!lazy);
  const [now, setNow] = useState(0);
  const [panel, setPanel] = useState<'assign' | 'ask' | 'notes' | null>(null);
  const [itemKey, setItemKey] = useState<string | null>(null);
  const subject = { subjectType: type, subjectId: id };

  const load = useCallback(async () => {
    try {
      setState(await teamworkApi.subject({ subjectType: type, subjectId: id }));
      setNow(Date.now());
      setFailed(null);
    } catch (e) {
      setFailed(errorMessage(e, 'Assignments and notes did not load.'));
    }
  }, [type, id]);

  useEffect(() => {
    if (!active) return;
    const first = setTimeout(() => void load(), 0);
    const stop = onWorkChange(() => void load());
    return () => {
      clearTimeout(first);
      stop();
    };
  }, [active, load]);

  const show = (next: 'assign' | 'ask' | 'notes') => {
    setActive(true);
    setPanel(next);
  };
  const me = authApi.getUser()?.id;
  const live = state?.questions.filter((q) => !q.finished) ?? [];
  const ready = !!state;

  return (
    <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => show('assign')} className={button}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {state?.assignee ? `With ${state.assignee.name}` : type === 'cleaning' ? 'Assign follow-up' : 'Assign'}
        </button>
        <button type="button" onClick={() => show('ask')} className={button}>
          <HelpCircle className="h-4 w-4" aria-hidden="true" /> Ask for approval
        </button>
        <button type="button" onClick={() => show('notes')} className={button}>
          <StickyNote className="h-4 w-4" aria-hidden="true" /> Notes{state?.notes.length ? ` (${state.notes.length})` : ''}
        </button>
        {extra}
        {failed ? <span role="alert" className="text-sm text-[var(--cc-hot)]">{failed}</span> : null}
      </div>
      {live.length ? (
        <ul className="mt-3 grid max-h-40 gap-2 overflow-y-auto">
          {live.map((q) => (
            <li key={q.key} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-4 py-2.5', q.status === 'open' ? 'bg-[var(--cc-sun)]' : q.status === 'declined' ? 'bg-[var(--cc-rose)]' : 'bg-[var(--cc-sky)]')}>
              <span className="min-w-0 flex-1 basis-56 break-words">
                <strong>{answerLine(q)}:</strong> {q.title}
                {q.answerNote ? <span className="block font-semibold">{q.answerNote}</span> : null}
              </span>
              <button type="button" onClick={() => setItemKey(q.key)} className="py-1 font-semibold underline underline-offset-4">
                {q.status === 'open' && q.toId === me ? 'Answer' : 'Open'}
              </button>
              {q.status !== 'open' && q.fromId === me ? (
                <button type="button" onClick={() => void finish(q, 'Cleared from your list')} className="py-1 font-semibold underline underline-offset-4">
                  Done with this
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {/* The forms start from what is already known, so they wait for it. */}
      {panel === 'assign' && ready ? (
        <AssignDrawer subject={subject} about={about} current={state.assignee?.id} onClose={() => setPanel(null)} onSaved={onChange} />
      ) : null}
      {panel === 'ask' && ready ? <AskDrawer subject={subject} about={about} amount={state.amount} onClose={() => setPanel(null)} /> : null}
      {panel === 'notes' && ready ? (
        <WorkDrawer title="Notes" subtitle={about} onClose={() => setPanel(null)}>
          <Notes subject={subject} notes={state.notes} now={now} onSaved={(notes) => setState((s) => s && { ...s, notes })} />
        </WorkDrawer>
      ) : null}
      {itemKey ? <ItemDrawer key={itemKey} itemKey={itemKey} onClose={() => setItemKey(null)} /> : null}
    </div>
  );
}
