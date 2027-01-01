'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Info, PanelLeftClose, PanelLeftOpen, Send, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { ChannelMark } from '@/components/calendar/home-row';
import { elapsed, Empty, Face, formatDay, primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass } from '@/components/teamwork/shared';
import { WorkBar } from '@/components/teamwork/work-bar';
import {
  conversationsApi,
  type Conversation,
  type ConversationMessage,
  type ReservationConversation,
} from '@/lib/conversations-api';
import { inboxApi, type ChatContext } from '@/lib/inbox-api';
import { errorMessage } from '@/lib/ops-api';
import { rulesApi, type RuleProblem } from '@/lib/rules-api';
import { cn } from '@/lib/utils';
import { DetailsPane } from './details-pane';
import { LogMenu } from './log-menu';
import { RuleAlerts } from './rule-alerts';

const iconButton = 'shrink-0 rounded-full p-2 hover:bg-[var(--cc-sky)]';

function sentAt(date: string): string {
  return new Date(date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function senderName(message: ConversationMessage): string {
  try {
    const sender = message.senderData ? (JSON.parse(message.senderData) as { first_name?: string }) : null;
    if (sender?.first_name) return sender.first_name;
  } catch {
    // Falls back to the role below.
  }
  return message.senderType === 'host' ? 'Team' : 'Guest';
}

type Sending = 'no' | 'checking' | 'sending';

/** One open chat. Mount it with a key per chat, so nothing carries over to the next one. */
export function ChatPane({
  chatKey,
  refresh,
  focused,
  onFocus,
  onClose,
  onChanged,
  onTriage,
}: {
  chatKey: string;
  /** Goes up when a new message arrived for this chat. */
  refresh: number;
  /** The list and the menu on the left are hidden. */
  focused: boolean;
  onFocus: (focused: boolean) => void;
  onClose: () => void;
  onChanged: () => void;
  onTriage: () => void;
}) {
  const [context, setContext] = useState<ChatContext | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [details, setDetails] = useState<boolean | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState<Sending>('no');
  const [problems, setProblems] = useState<RuleProblem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const thread = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  });

  const loadContext = useCallback(async () => {
    const next = await inboxApi.context(chatKey);
    setContext(next);
    // Beside the chat when there is room; on a small screen only when asked.
    setDetails((shown) => shown ?? window.innerWidth >= 1280);
    setNow(Date.now());
    return next;
  }, [chatKey]);

  const load = useCallback(async () => {
    try {
      const next = await loadContext();
      const chat = await conversationsApi.getConversationDetails(next.conversationId, next.type);
      setConversation({ ...chat.data.conversation, type: chat.data.type } as Conversation);
      setMessages(chat.data.messages);
      setError(null);
      await conversationsApi.markConversationRead(next.conversationId).catch(() => {
        // Stays unread; opening it again tries once more.
      });
      changed.current();
      const review = await rulesApi.review(next.conversationId).catch(() => null);
      if (review?.flagged) await loadContext();
    } catch (e) {
      setError(errorMessage(e, 'This chat did not load.'));
    }
  }, [loadContext]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load, refresh]);

  const count = messages?.length;
  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [count]);

  const send = async (known?: RuleProblem[]) => {
    const text = draft.trim();
    if (!text || sending !== 'no' || !context) return;
    setNotice(null);
    let checked = true;
    if (!known && context.rules.length) {
      setSending('checking');
      const result = await rulesApi
        .check(context.conversationId, text)
        .catch(() => ({ checked: false, problems: [] as RuleProblem[] }));
      checked = result.checked;
      if (result.problems.length) {
        setProblems(result.problems);
        setSending('no');
        return;
      }
    }
    setSending('sending');
    try {
      const sent = await conversationsApi.sendMessage(context.conversationId, text, context.type);
      setMessages((all) => (all?.some((m) => m.id === sent.id) ? all : [...(all ?? []), sent]));
      setDraft('');
      setProblems([]);
      if (!checked) setNotice('Sent, but not checked against the team rules. The AI did not answer.');
      if (known?.length) {
        await rulesApi.sentAnyway(context.conversationId, text, sent.id, known).catch(() => {
          toast.error('The reply was sent, but the rule flag was not saved.');
        });
        await loadContext().catch(() => null);
      }
      changed.current();
    } catch (e) {
      setNotice(errorMessage(e, 'The message was not sent. Try again.'));
    } finally {
      setSending('no');
    }
  };

  const head = (
    <header className="flex shrink-0 items-center gap-2 border-b border-[var(--cc-line)] px-4 py-3">
      <button
        type="button"
        onClick={() => onFocus(!focused)}
        aria-label={focused ? 'Show the chat list and menu' : 'Hide the chat list and menu'}
        title={focused ? 'Show the chat list and menu' : 'Hide the chat list and menu'}
        className={cn(iconButton, 'max-lg:hidden')}
      >
        {focused ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
      </button>
      {context ? (
        <>
          <Face name={context.guest.name} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold leading-tight">{context.guest.name}</h2>
            <p className="flex min-w-0 items-center gap-2 text-sm text-[var(--cc-mute)]">
              <ChannelMark channel={context.channel} />
              <span className="truncate">
                {[
                  context.home?.name,
                  context.stay.arrival && context.stay.departure
                    ? `${formatDay(context.stay.arrival)} to ${formatDay(context.stay.departure)}`
                    : '',
                  context.type === 'inquiry' ? 'Not booked yet' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </p>
          </div>
        </>
      ) : (
        <div className="flex-1" />
      )}
      <button type="button" onClick={onTriage} aria-label="Summary and next steps" title="Summary and next steps" className={iconButton}>
        <Sparkles className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => setDetails((d) => !d)}
        aria-pressed={!!details}
        aria-label={details ? 'Hide details' : 'Show details'}
        title={details ? 'Hide details' : 'Show details'}
        className={cn(iconButton, details && 'bg-[var(--cc-sky)]')}
      >
        <Info className="h-5 w-5" />
      </button>
      <button type="button" onClick={onClose} aria-label="Close chat" title="Close chat" className={iconButton}>
        <X className="h-5 w-5" />
      </button>
    </header>
  );

  if (error && !context)
    return (
      <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col">
        {head}
        <div role="alert" className="p-6">
          <p>{error}</p>
          <button type="button" onClick={() => void load()} className={cn(quietButton, 'mt-4')}>Try again</button>
        </div>
      </section>
    );

  return (
    <>
      <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col">
        {head}
        {/* While a stopped reply is shown, the room goes to the messages. */}
        {context && !problems.length ? <RuleAlerts context={context} now={now} onChanged={() => void loadContext().catch(() => null)} /> : null}
        {context && !problems.length ? (
          <div className="shrink-0 border-b border-[var(--cc-line)] px-5 py-2.5">
            <WorkBar
              type="chat"
              id={context.conversationId}
              about={[context.guest.name, context.home?.name].filter(Boolean).join(', ')}
              onChange={onChanged}
              extra={
                conversation?.type === 'reservation' ? (
                  <LogMenu reservation={conversation as ReservationConversation} onDone={() => void loadContext().catch(() => null)} />
                ) : null
              }
            />
          </div>
        ) : null}

        <div ref={thread} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {error && context ? <p role="alert" className="text-[var(--cc-hot)]">{error}</p> : null}
          {!messages && !error ? <Empty>Opening the chat…</Empty> : null}
          {messages?.length === 0 ? <Empty>No messages yet. New ones appear here by themselves.</Empty> : null}
          {messages?.map((m) => {
            const ours = m.senderType === 'host';
            return (
              <div key={m.id} className={cn('flex flex-col', ours ? 'items-end' : 'items-start')}>
                <p
                  className={cn(
                    'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5',
                    ours ? 'bg-[var(--cc-deep)] text-white' : 'bg-[var(--cc-sky)]',
                  )}
                >
                  {m.body}
                </p>
                <span className="mt-1 text-xs text-[var(--cc-mute)]">
                  {senderName(m)}, {sentAt(m.messageCreatedAt)}
                </span>
              </div>
            );
          })}
        </div>

        {context ? (
          <div className="shrink-0 border-t border-[var(--cc-line)] px-5 py-3">
            {problems.length ? (
              <div role="alert" className="mb-3 rounded-xl bg-[var(--cc-rose)] px-4 py-3">
                <strong>This reply goes against {problems.length === 1 ? 'a team rule' : 'team rules'}. It was not sent.</strong>
                <ul className="mt-1 space-y-1">
                  {problems.map((p) => (
                    <li key={p.ruleId}>
                      <span className="font-semibold">{p.title}:</span> {p.reason}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => {
                      setProblems([]);
                      box.current?.focus();
                    }}
                  >
                    Change the reply
                  </button>
                  <button type="button" className={quietButton} disabled={sending !== 'no'} onClick={() => void send(problems)}>
                    Send it anyway
                  </button>
                </div>
                <p className="mt-2 text-sm">If you send it anyway, it is listed under Knowledge hub, Flagged replies.</p>
              </div>
            ) : null}
            {notice ? <p role="status" className="mb-2 text-[var(--cc-hot)]">{notice}</p> : null}
            <div className="flex items-end gap-3">
              <textarea
                ref={box}
                rows={2}
                value={draft}
                maxLength={5000}
                aria-label="Reply to the guest"
                placeholder="Write a reply to the guest"
                disabled={sending !== 'no'}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setProblems([]);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    if (!problems.length) void send();
                  }
                }}
                className={cn(inputClass, 'max-h-48 min-h-[68px] resize-y')}
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={sending !== 'no' || !draft.trim() || problems.length > 0}
                className={cn(primaryButton, 'shrink-0 gap-2')}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {sending === 'checking' ? 'Checking the rules…' : sending === 'sending' ? 'Sending…' : 'Send'}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[var(--cc-mute)]">
              Goes to the guest&apos;s {context.channel} chat. Ctrl+Enter sends.
              {messages?.length && now ? ` Last message ${elapsed(messages[messages.length - 1].messageCreatedAt, now)} ago.` : ''}
            </p>
          </div>
        ) : null}
      </section>
      {context && details ? <DetailsPane context={context} onClose={() => setDetails(false)} /> : null}
    </>
  );
}
