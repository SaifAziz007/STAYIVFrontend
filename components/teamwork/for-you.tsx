'use client';

import { useState, type ReactNode } from 'react';
import type { MyWork, WorkItem } from '@/lib/teamwork-api';
import { elapsed, Empty, Face, primaryButton, quietButton, usd } from '@/components/dashboard/ui';
import { cn } from '@/lib/utils';
import { AskDrawer, AssignDrawer } from './forms';
import { ItemDrawer } from './item-drawer';
import { AnswerButtons, answerLine, finish, firstName } from './shared';

const SHOWN = 3;
const TINTS = ['bg-[var(--cc-rose)]', 'bg-[var(--cc-sun)]', 'bg-[var(--cc-sky)]'];

const place = (i: WorkItem) => [i.guestName, i.propertyName].filter(Boolean).join(', ');

function Row({ item, now, who, line, onOpen, children }: { item: WorkItem; now: number; who: string | null; line: string; onOpen: () => void; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-t border-[var(--cc-line)] py-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left hover:opacity-80">
        <Face name={who} />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{item.title}</span>
          <span className="block break-words text-[var(--cc-mute)]">
            {place(item) ? `${place(item)}. ` : ''}{line} {elapsed(item.since, now)} ago
          </span>
          {item.lastNote ? (
            <span className="line-clamp-2 break-words">
              {firstName(item.lastNote.author)}: {item.lastNote.body}
            </span>
          ) : null}
        </span>
      </button>
      {children}
    </li>
  );
}

function List({ title, empty, items, render }: { title: string; empty: string; items: WorkItem[]; render: (item: WorkItem) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 5);
  return (
    <div className="min-w-0">
      <h3 className="text-[17px] font-bold">
        {title} {items.length ? <span className="font-normal text-[var(--cc-mute)]">{items.length}</span> : null}
      </h3>
      {items.length === 0 ? <p className="mt-2 text-[var(--cc-mute)]">{empty}</p> : <ul className="mt-2">{shown.map(render)}</ul>}
      {items.length > 5 ? (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`${quietButton} mt-2`}>
          {all ? 'Show fewer' : `Show ${items.length - 5} more`}
        </button>
      ) : null}
    </div>
  );
}

/** Everything that waits on the signed-in person, and what they wait on others for. */
export function ForYou({ data, now, full = false, openKey, onOpenKey }: { data: MyWork; now: number; full?: boolean; openKey?: string | null; onOpenKey?: (key: string | null) => void }) {
  const [localKey, setLocalKey] = useState<string | null>(null);
  const [form, setForm] = useState<'task' | 'ask' | null>(null);
  const [all, setAll] = useState(false);
  const key = openKey === undefined ? localKey : openKey;
  const open = onOpenKey ?? setLocalKey;
  const { approvals, tasks, answers, waitingOn, finished } = data;
  const shown = full || all ? approvals : approvals.slice(0, SHOWN);

  return (
    <section aria-label="For you" className="flex min-w-0 flex-col gap-7 rounded-2xl bg-[var(--cc-card)] p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold leading-tight">
            {approvals.length ? 'Waiting for your approval' : 'Nothing needs your approval'}
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setForm('task')} className={quietButton}>New task</button>
            <button type="button" onClick={() => setForm('ask')} className={quietButton}>Ask for approval</button>
          </div>
        </div>
        {approvals.length === 0 ? (
          <Empty>When someone on the team asks you to approve something, the question and the story behind it show up here.</Empty>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((a, i) => (
              <li key={a.key} className={cn('flex min-w-0 flex-col rounded-xl p-5', TINTS[i % TINTS.length])}>
                <div className="flex items-center gap-2.5">
                  <Face name={a.from} />
                  <span className="min-w-0 flex-1 truncate"><strong>{a.from ?? 'Someone'}</strong> asks</span>
                  <span className="shrink-0 text-sm text-[var(--cc-mute)]">{elapsed(a.since, now)}</span>
                </div>
                {a.amount !== null ? <p className="mt-3 text-3xl font-extrabold leading-tight tracking-tight">{usd(a.amount)}</p> : null}
                <h3 className={cn('break-words text-[17px] font-bold leading-snug', a.amount === null && 'mt-3')}>{a.title}</h3>
                {place(a) ? <p className="text-[var(--cc-mute)]">{place(a)}</p> : null}
                {a.story ? <p className="mt-2 line-clamp-5 break-words">{a.story}</p> : null}
                <button type="button" onClick={() => open(a.key)} className="mt-2 self-start py-1 font-semibold underline underline-offset-4">
                  Read the whole story
                </button>
                <div className="mt-auto pt-4">
                  <AnswerButtons item={a} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {!full && approvals.length > SHOWN ? (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`${quietButton} mt-4`}>
            {all ? 'Show fewer' : `Show ${approvals.length - SHOWN} more`}
          </button>
        ) : null}
      </div>

      {answers.length ? (
        <div>
          <h3 className="text-[17px] font-bold">Answers to your questions</h3>
          <ul className="mt-3 grid gap-3">
            {answers.map((a) => (
              <li key={a.key} className={cn('flex flex-wrap items-center gap-4 rounded-xl p-4', a.status === 'declined' ? 'bg-[var(--cc-rose)]' : 'bg-[var(--cc-sky)]')}>
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-bold">{answerLine(a)}</p>
                  <p className="break-words">{a.title}{place(a) ? ` (${place(a)})` : ''}</p>
                  {a.answerNote ? <p className="mt-1 break-words font-semibold">{a.answerNote}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => open(a.key)} className={quietButton}>Open</button>
                  <button type="button" onClick={() => void finish(a, 'Cleared from your list')} className={primaryButton}>Done with this</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-x-10 gap-y-7 lg:grid-cols-2">
        <List
          title="Your tasks"
          empty="Nobody has given you a task."
          items={tasks}
          render={(t) => (
            <Row key={t.key} item={t} now={now} who={t.from} onOpen={() => open(t.key)} line={t.from && t.fromId !== t.toId ? `From ${t.from},` : 'Added'}>
              <button type="button" aria-label={`Mark done: ${t.title}`} onClick={() => void finish(t, 'Marked as done')} className={quietButton}>Done</button>
            </Row>
          )}
        />
        <List
          title="You are waiting on"
          empty="Tasks you give out and questions you ask show up here until they are done."
          items={waitingOn}
          render={(t) => (
            <Row key={t.key} item={t} now={now} who={t.to} onOpen={() => open(t.key)} line={t.kind === 'approval' ? `Asked ${t.to ?? 'someone'}` : `Given to ${t.to ?? 'someone'}`} />
          )}
        />
      </div>

      {full && finished.length ? (
        <List
          title="Finished lately"
          empty=""
          items={finished}
          render={(t) => (
            <Row key={t.key} item={t} now={now} who={t.kind === 'approval' ? t.answeredBy : t.to} onOpen={() => open(t.key)} line={t.kind === 'approval' ? answerLine(t) : `${t.to ?? 'Someone'} finished it`} />
          )}
        />
      ) : null}

      {key ? <ItemDrawer key={key} itemKey={key} onClose={() => open(null)} /> : null}
      {form === 'task' ? <AssignDrawer subject={{ subjectType: 'general' }} onClose={() => setForm(null)} /> : null}
      {form === 'ask' ? <AskDrawer subject={{ subjectType: 'general' }} about="For a question about a guest, ask from the chat so the story is written for you." onClose={() => setForm(null)} /> : null}
    </section>
  );
}
