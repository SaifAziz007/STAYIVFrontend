'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { authApi } from '@/lib/auth';
import { errorMessage } from '@/lib/ops-api';
import { teamworkApi, type Subject, type SubjectType, type WorkPerson } from '@/lib/teamwork-api';
import { inputClass, Labelled, WorkDrawer } from './shared';

function usePeople(type: SubjectType) {
  const [people, setPeople] = useState<WorkPerson[] | null>(null);
  useEffect(() => {
    let live = true;
    teamworkApi
      .people(type)
      .then((p) => live && setPeople(p))
      .catch((e) => {
        toast.error(errorMessage(e, 'The team list did not load.'));
        if (live) setPeople([]);
      });
    return () => {
      live = false;
    };
  }, [type]);
  return people;
}

function PersonSelect({ id, people, value, onChange, me }: { id: string; people: WorkPerson[] | null; value: string; onChange: (id: string) => void; me?: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={!people} className={inputClass}>
      <option value="">{people ? 'Choose a person' : 'Loading the team'}</option>
      {people?.map((p) => (
        <option key={p.id} value={p.id}>
          {p.id === me ? `Me (${p.name})` : `${p.name}, ${p.job}`}
        </option>
      ))}
    </select>
  );
}

/** Give a chat, a record or a new task to one person. */
export function AssignDrawer({
  subject,
  about,
  current,
  onClose,
  onSaved,
}: {
  subject: Subject;
  about?: string;
  current?: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const people = usePeople(subject.subjectType);
  const isNew = !subject.subjectId;
  const [toId, setToId] = useState(current ?? '');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (to: string | null) => {
    setBusy(true);
    try {
      const { assignee } = await teamworkApi.assign({
        ...subject,
        toId: to,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
      });
      toast.success(assignee ? `${assignee.name} has it now` : 'Nobody has it now');
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not assigned. Try again.'));
      setBusy(false);
    }
  };

  return (
    <WorkDrawer
      title={isNew ? 'New task' : 'Assign to someone'}
      subtitle={about}
      onClose={onClose}
      footer={
        <>
          {current && !isNew && subject.subjectType !== 'general' ? (
            <button type="button" disabled={busy} onClick={() => void save(null)} className={`${quietButton} mr-auto`}>
              Take it back
            </button>
          ) : null}
          <button type="button" disabled={busy || !toId || (isNew && !title.trim())} onClick={() => void save(toId)} className={primaryButton}>
            Assign
          </button>
        </>
      }
    >
      {isNew ? (
        <Labelled id="work-title" label="What needs doing?">
          <input id="work-title" autoFocus maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
        </Labelled>
      ) : null}
      <Labelled id="work-person" label="Who should do it?" hint={isNew ? undefined : 'Only people with access to this page are listed.'}>
        <PersonSelect id="work-person" people={people} value={toId} onChange={setToId} me={authApi.getUser()?.id} />
      </Labelled>
      <Labelled id="work-message" label="Note (optional)">
        <textarea
          id="work-message"
          rows={4}
          maxLength={4000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything they should know before they start"
          className={inputClass}
        />
      </Labelled>
    </WorkDrawer>
  );
}

/** Ask someone to approve something, with the story so far written for them. */
export function AskDrawer({
  subject,
  about,
  amount,
  onClose,
  onSaved,
}: {
  subject: Subject;
  about?: string;
  amount?: number | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const me = authApi.getUser()?.id;
  const people = usePeople(subject.subjectType)?.filter((p) => p.id !== me) ?? null;
  const [chosen, setChosen] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [money, setMoney] = useState(amount ? String(amount) : '');
  const [story, setStory] = useState('');
  const [drafting, setDrafting] = useState(!!subject.subjectId);
  const [byAi, setByAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const typed = useRef(false);
  // Questions nearly always go to the person who runs the business.
  const toId = chosen ?? people?.find((p) => p.admin)?.id ?? '';
  const { subjectType, subjectId } = subject;

  useEffect(() => {
    if (!subjectId) return;
    let live = true;
    teamworkApi
      .story({ subjectType, subjectId })
      .then((s) => {
        // Never overwrite what the person started writing meanwhile.
        if (!live || typed.current) return;
        setStory(s.text);
        setByAi(s.ai);
      })
      .catch(() => live && toast.error('The summary could not be written. Write what happened yourself.'))
      .finally(() => live && setDrafting(false));
    return () => {
      live = false;
    };
  }, [subjectType, subjectId]);

  const parsed = money.trim() ? Number(money.replace(/[$,\s]/g, '')) : undefined;
  const badAmount = parsed !== undefined && !(parsed >= 0);

  const send = async () => {
    setBusy(true);
    try {
      const { to } = await teamworkApi.ask({
        ...subject,
        toId,
        question: question.trim(),
        story: story.trim() || undefined,
        amount: parsed,
      });
      toast.success(`${to} has been asked`, { description: question.trim() });
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'The question was not sent. Try again.'));
      setBusy(false);
    }
  };

  return (
    <WorkDrawer
      title="Ask for approval"
      subtitle={about}
      onClose={onClose}
      footer={
        <button type="button" disabled={busy || drafting || !toId || !question.trim() || badAmount} onClick={() => void send()} className={primaryButton}>
          Send question
        </button>
      }
    >
      <Labelled id="ask-person" label="Who decides?">
        <PersonSelect id="ask-person" people={people} value={toId} onChange={setChosen} />
      </Labelled>
      <Labelled id="ask-question" label="What do you need approved?">
        <input
          id="ask-question"
          autoFocus
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="For example: can we refund one night?"
          className={inputClass}
        />
      </Labelled>
      <Labelled id="ask-amount" label="Amount in dollars (optional)" hint={badAmount ? 'Use numbers only, for example 180.' : undefined}>
        <input id="ask-amount" inputMode="decimal" value={money} onChange={(e) => setMoney(e.target.value)} className={inputClass} />
      </Labelled>
      <Labelled
        id="ask-story"
        label="What happened so far"
        hint={byAi ? 'Written by AI from the chat. Check it before you send.' : undefined}
      >
        <textarea
          id="ask-story"
          rows={8}
          maxLength={4000}
          value={story}
          onChange={(e) => {
            typed.current = true;
            setDrafting(false);
            setStory(e.target.value);
          }}
          placeholder={drafting ? 'Reading the chat and writing a summary' : 'Tell the whole story, so they can decide without asking you back'}
          aria-busy={drafting}
          className={inputClass}
        />
      </Labelled>
    </WorkDrawer>
  );
}
