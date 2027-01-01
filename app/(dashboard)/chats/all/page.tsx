'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { ChatTriageDrawer, conversationKey } from '@/components/chats/chat-triage';
import FilterDrawer from '@/components/chats/filter-drawer';
import { SyncProgress } from '@/components/chats/sync-progress';
import { Empty, plural, quietButton, THEME } from '@/components/dashboard/ui';
import { ChatPane } from '@/components/inbox/chat-pane';
import { ChatRow } from '@/components/inbox/chat-row';
import { CHANNEL_COLORS } from '@/components/calendar/home-row';
import { InboxFilters, InboxSort } from '@/components/inbox/inbox-filters';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { useConversationSync } from '@/hooks/useConversationSync';
import { useRealtimeConversations } from '@/hooks/useRealtimeConversations';
import { useRestOfWindow } from '@/hooks/useRestOfWindow';
import { authApi } from '@/lib/auth';
import { filtersFromSearchParams, filtersToSearchParams, hasActiveFilters, type ChatFilters } from '@/lib/chat-filters';
import { conversationsApi, type ChatFilterOptions, type Conversation } from '@/lib/conversations-api';
import { inboxApi, type Previews } from '@/lib/inbox-api';
import { errorMessage } from '@/lib/ops-api';
import { setSidebarHidden } from '@/lib/sidebar';
import { cn } from '@/lib/utils';

const PAGE = 30;

function Inbox() {
  const router = useRouter();
  const params = useSearchParams();
  const openKey = params.get('open');
  const query = useMemo(() => {
    const only = new URLSearchParams(params.toString());
    only.delete('open');
    only.delete('type');
    return only.toString();
  }, [params]);
  const filters = useMemo(() => filtersFromSearchParams(new URLSearchParams(query)), [query]);

  const [chats, setChats] = useState<Conversation[] | null>(null);
  const [previews, setPreviews] = useState<Previews>({});
  const [total, setTotal] = useState(0);
  const [count, setCount] = useState({ query, size: PAGE });
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [options, setOptions] = useState<ChatFilterOptions | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  /** With a chat open the filters fold away, so the chat gets the height. */
  const [filtering, setFiltering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [triage, setTriage] = useState<string | null>(null);
  const [arrived, setArrived] = useState(0);
  const { ref, height } = useRestOfWindow(540);
  const size = count.query === query ? count.size : PAGE;

  const show = useCallback(
    (next: { filters?: ChatFilters; open?: { key: string; type: string } | null }) => {
      const to = next.filters ? filtersToSearchParams(next.filters) : new URLSearchParams(query);
      const open = next.open === undefined ? (openKey ? { key: openKey, type: params.get('type') ?? '' } : null) : next.open;
      if (open) {
        to.set('open', open.key);
        if (open.type) to.set('type', open.type);
      }
      const url = `/chats/all${to.size ? `?${to}` : ''}`;
      // Opening a chat can be undone with the browser's back button; typing a filter cannot.
      if (next.open && !openKey) router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [openKey, params, query, router],
  );

  // A slow answer to an older question must not replace a newer one.
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const res = await conversationsApi.getConversations(1, size, undefined, filters);
      if (mine !== turn.current) return;
      setChats(res.data);
      setTotal(res.pagination.total ?? res.data.length);
      setNow(Date.now());
      setError(null);
      const texts = await inboxApi.previews(res.data.map(conversationKey)).catch(() => null);
      if (texts && mine === turn.current) setPreviews(texts);
    } catch (e) {
      if (mine === turn.current) setError(errorMessage(e, 'The chats did not load.'));
    }
  }, [filters, size]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  useEffect(() => {
    conversationsApi
      .getFilterOptions()
      .then(setOptions)
      .catch(() => {
        // The dropdowns stay empty; search and the other filters still work.
      });
  }, []);

  useRealtimeConversations({
    userId: authApi.getUser()?.id ?? '',
    onMessageReceived: (update) => {
      void load();
      if (openKey && (update.conversationId === openKey || update.reservationId === openKey)) setArrived((n) => n + 1);
    },
  });

  const focus = useCallback((on: boolean) => {
    setFocused(on);
    setSidebarHidden(on);
  }, []);
  // Leaving the page brings the menu back.
  useEffect(() => () => setSidebarHidden(false), []);

  const { syncing, job, counts, start } = useConversationSync({ onComplete: () => void load() });
  const startSync = useRef(start);
  useEffect(() => {
    startSync.current = start;
  });
  const actions = useMemo(
    () => (
      <Button variant="outline" disabled={syncing} onClick={() => void startSync.current()}>
        <RefreshCw className={cn('mr-2 h-4 w-4', syncing && 'animate-spin')} />
        {syncing ? 'Getting messages…' : 'Get new messages'}
      </Button>
    ),
    [syncing],
  );
  usePageHeader({ title: 'Inbox', description: 'Every guest chat in one place', actions });

  const names = new Map(options?.teamMembers.map((m) => [m.id, m.name || m.email]));
  const handlerOf = (c: Conversation) => names.get((c as { assignedToId?: string }).assignedToId ?? '') ?? null;
  const close = () => {
    focus(false);
    show({ open: null });
  };

  return (
    <div className={cn(THEME, CHANNEL_COLORS, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div className={cn(openKey && !filtering && !syncing ? 'hidden' : 'pb-4')}>
        {syncing ? <SyncProgress job={job} counts={counts} syncing={syncing} /> : null}
        <InboxFilters filters={filters} options={options} onChange={(next) => show({ filters: next })} onMore={() => setMoreOpen(true)} />
      </div>

      <div
        ref={ref}
        style={{ height }}
        className="relative flex overflow-hidden rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]"
      >
        <section
          aria-label="Chats"
          className={cn(
            'flex min-w-0 flex-col',
            openKey ? 'w-[20rem] shrink-0 border-r border-[var(--cc-line)] max-lg:hidden' : 'flex-1',
            openKey && focused && 'hidden',
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-2">
            <p aria-live="polite" className="text-sm text-[var(--cc-mute)]">
              {chats ? plural(total, 'chat') : 'Loading chats…'}
            </p>
            {openKey ? (
              <button
                type="button"
                aria-expanded={filtering}
                onClick={() => setFiltering((on) => !on)}
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-full border border-[var(--cc-line)] px-4 hover:bg-[var(--cc-sky)]',
                  hasActiveFilters(filters) && 'border-[var(--cc-teal)] bg-[var(--cc-sky)] font-semibold',
                )}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {hasActiveFilters(filters) ? 'Filtered' : 'Filter'}
              </button>
            ) : (
              <InboxSort filters={filters} onChange={(next) => show({ filters: next })} />
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            {error ? (
              <div role="alert" className="px-4 py-3">
                <p>{error}</p>
                <button type="button" onClick={() => void load()} className={cn(quietButton, 'mt-3')}>Try again</button>
              </div>
            ) : null}
            {chats?.length === 0 && !error ? (
              <div className="px-4">
                <Empty>
                  {hasActiveFilters(filters)
                    ? 'No chats match these filters. Clear them to see everything.'
                    : 'No chats yet. Use "Get new messages" to read them from your booking system.'}
                </Empty>
              </div>
            ) : null}
            <ul className="space-y-1">
              {chats?.map((c) => {
                const key = conversationKey(c);
                return (
                  <li key={`${c.type}-${c.id}`}>
                    <ChatRow
                      chat={c}
                      preview={previews[key]}
                      handler={handlerOf(c)}
                      now={now}
                      selected={key === openKey}
                      wide={!openKey}
                      onOpen={() => show({ open: { key, type: c.type } })}
                    />
                  </li>
                );
              })}
            </ul>
            {chats && chats.length < total ? (
              <div className="pt-4 text-center">
                <button type="button" onClick={() => setCount({ query, size: size + PAGE })} className={quietButton}>
                  Show more
                </button>
              </div>
            ) : null}
          </div>
        </section>
        {openKey ? (
          <ChatPane
            key={openKey}
            chatKey={openKey}
            refresh={arrived}
            focused={focused}
            onFocus={focus}
            onClose={close}
            onChanged={() => void load()}
            onTriage={() => setTriage(openKey)}
          />
        ) : null}
      </div>

      <FilterDrawer
        open={moreOpen}
        onOpenChange={setMoreOpen}
        filters={filters}
        options={options}
        onApply={(next) => show({ filters: next })}
      />
      {triage ? (
        <ChatTriageDrawer
          key={triage}
          conversationId={triage}
          team={options?.teamMembers ?? []}
          onClose={() => setTriage(null)}
          onChanged={() => void load()}
        />
      ) : null}
    </div>
  );
}

export default function InboxPage() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}
