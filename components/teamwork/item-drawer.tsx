'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { elapsed, Empty, formatDay, primaryButton, quietButton, usd } from '@/components/dashboard/ui';
import { errorMessage } from '@/lib/ops-api';
import { onWorkChange, teamworkApi, type WorkDetail } from '@/lib/teamwork-api';
import { cn } from '@/lib/utils';
import { AssignDrawer } from './forms';
import { AnswerButtons, answerLine, finish, Notes, WorkDrawer } from './shared';

/** The whole story behind one task or question, with everything needed to act on it. */
export function ItemDrawer({ itemKey, onClose }: { itemKey: string; onClose: () => void }) {
  const [data, setData] = useState<WorkDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await teamworkApi.detail(itemKey);
      setData(next);
      setNow(Date.now());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'This did not load. Close it and try again.'));
    }
  }, [itemKey]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const stop = onWorkChange(() => void load());
    return () => {
      clearTimeout(first);
      stop();
    };
  }, [load]);

  if (!data) {
    return (
      <WorkDrawer title={error ? 'Not available' : 'Loading'} onClose={onClose}>
        {error ? <Empty>{error}</Empty> : <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-gray-100 motion-reduce:animate-none dark:bg-muted" />}
      </WorkDrawer>
    );
  }

  const { item, stay, messages } = data;
  const isQuestion = item.kind === 'approval';
  const answered = isQuestion && ['approved', 'conditional', 'declined'].includes(item.status);
  const place = [item.guestName, item.propertyName].filter(Boolean).join(', ');

  return (
    <WorkDrawer
      title={isQuestion ? 'Approval' : 'Task'}
      subtitle={place || undefined}
      onClose={onClose}
      footer={
        <>
          {!isQuestion && !item.finished && data.canFinish ? (
            <>
              <button type="button" onClick={() => setAssigning(true)} className={cn(quietButton, 'mr-auto')}>
                Give to someone else
              </button>
              <button type="button" onClick={() => void finish(item, 'Marked as done').then(onClose)} className={primaryButton}>
                Mark done
              </button>
            </>
          ) : null}
          {isQuestion && !item.finished && data.canFinish ? (
            <button
              type="button"
              onClick={() => void finish(item, answered ? 'Cleared from your list' : 'Question withdrawn').then(onClose)}
              className={answered ? primaryButton : quietButton}
            >
              {answered ? 'Done with this' : 'Withdraw question'}
            </button>
          ) : null}
        </>
      }
    >
      <div>
        {item.amount !== null ? <p className="text-4xl font-extrabold leading-tight tracking-tight">{usd(item.amount)}</p> : null}
        <h3 className="break-words text-xl font-bold leading-snug">{item.title}</h3>
        <p className="mt-1 text-[var(--cc-mute)]">
          {isQuestion
            ? `${item.from ?? 'Someone'} asked ${item.to ?? 'someone'}`
            : `${item.to ?? 'Nobody'} has it${item.from && item.fromId !== item.toId ? `, given by ${item.from}` : ''}`}
        </p>
      </div>

      {answered ? (
        <div className={cn('rounded-xl p-4', item.status === 'declined' ? 'bg-[var(--cc-rose)]' : 'bg-[var(--cc-sky)]')}>
          <p className="font-bold">{answerLine(item)}</p>
          {item.answerNote ? <p className="mt-1 whitespace-pre-wrap break-words">{item.answerNote}</p> : null}
          {data.canAnswer && !item.finished ? (
            <button type="button" onClick={() => void teamworkApi.reopen(item.key).catch((e) => setError(errorMessage(e)))} className="mt-2 font-semibold underline underline-offset-4">
              Change my answer
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? <p role="alert" className="font-semibold text-[var(--cc-hot)]">{error}</p> : null}

      {item.story ? (
        <section aria-label="What happened">
          <h3 className="font-bold">What happened</h3>
          <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed">{item.story}</p>
        </section>
      ) : null}

      {isQuestion && item.status === 'open' && data.canAnswer ? <AnswerButtons item={item} /> : null}

      {stay ? (
        <dl className="grid grid-cols-3 gap-4 rounded-xl border border-[var(--cc-line)] p-4">
          <div>
            <dt className="text-sm text-[var(--cc-mute)]">Stay</dt>
            <dd className="font-semibold">{stay.arrival && stay.departure ? `${formatDay(stay.arrival)} to ${formatDay(stay.departure)}` : 'No dates'}</dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--cc-mute)]">Booked on</dt>
            <dd className="font-semibold capitalize">{stay.platform}</dd>
          </div>
          {stay.total ? (
            <div>
              <dt className="text-sm text-[var(--cc-mute)]">Booking total</dt>
              <dd className="font-semibold">{usd(stay.total)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {messages.length ? (
        <section aria-label="Last messages with the guest">
          <h3 className="font-bold">Last messages with the guest</h3>
          <ul className="mt-3 grid gap-2">
            {messages.map((m) => (
              <li key={m.id} className={cn('max-w-[85%] rounded-2xl px-4 py-2.5', m.guest ? 'justify-self-start border border-[var(--cc-line)]' : 'justify-self-end bg-[var(--cc-sky)]')}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className="mt-0.5 text-sm text-[var(--cc-mute)]">
                  {m.guest ? 'Guest' : 'Our team'}, {elapsed(m.at, now)} ago
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.chatLink || data.recordLink ? (
        <div className="flex flex-wrap gap-2">
          {data.chatLink ? <Link href={data.chatLink} onClick={onClose} className={quietButton}>Open the chat</Link> : null}
          {data.recordLink && data.recordLink !== data.chatLink ? <Link href={data.recordLink} onClick={onClose} className={quietButton}>Open the record</Link> : null}
        </div>
      ) : null}

      <Notes
        subject={{ subjectType: item.subjectType, subjectId: item.subjectId }}
        notes={data.notes}
        now={now}
        onSaved={(notes) => setData((d) => d && { ...d, notes })}
      />
      {assigning ? (
        <AssignDrawer
          subject={{ subjectType: item.subjectType, subjectId: item.subjectId }}
          about={item.title}
          current={item.toId ?? undefined}
          onClose={() => setAssigning(false)}
        />
      ) : null}
    </WorkDrawer>
  );
}
