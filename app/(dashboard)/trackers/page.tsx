'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { NewTracker, OrderTrackers } from '@/components/trackers/tracker-drawers';
import { TrackerView } from '@/components/trackers/tracker-view';
import { authApi } from '@/lib/auth';
import { errorMessage } from '@/lib/ops-api';
import { TRACKER_CHANGED, trackersApi, type TrackerTab } from '@/lib/trackers-api';
import { cn } from '@/lib/utils';

const LAST = 'stayiv_tracker_last';

function TrackersContent() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get('id');
  const rowId = params.get('row');
  const showDue = params.get('show') === 'due';
  const [tabs, setTabs] = useState<TrackerTab[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [last] = useState(() => (typeof window === 'undefined' ? null : localStorage.getItem(LAST)));
  const [me] = useState(() => (typeof window === 'undefined' ? null : (authApi.getUser()?.id ?? null)));
  usePageHeader({ title: 'Trackers', description: 'Your own lists, with any columns you like and reminders for due dates' });

  const load = useCallback(async () => {
    try {
      setTabs(await trackersApi.list());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'The trackers did not load.'));
    }
  }, []);
  useEffect(() => {
    let timer = setTimeout(() => void load());
    const onChanged = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 500);
    };
    window.addEventListener(TRACKER_CHANGED, onChanged);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(TRACKER_CHANGED, onChanged);
    };
  }, [load]);

  const current = tabs?.find((t) => t.id === asked) ?? (asked ? undefined : (tabs?.find((t) => t.id === last) ?? tabs?.[0]));
  const currentId = current?.id;
  useEffect(() => {
    if (currentId) localStorage.setItem(LAST, currentId);
  }, [currentId]);

  const go = useCallback((id: string) => router.push(`/trackers?id=${id}`, { scroll: false }), [router]);
  const openRow = useCallback(
    (row: string | null) => router.replace(`/trackers?id=${currentId}${row ? `&row=${row}` : ''}`, { scroll: false }),
    [currentId, router],
  );
  const gone = useCallback(() => {
    router.replace('/trackers', { scroll: false });
    void load();
  }, [load, router]);

  return (
    <div className={cn(THEME, 'text-[15px] text-[var(--cc-ink)]')}>
      <div className="mb-4 flex items-center gap-1 border-b border-[var(--cc-line)]">
        <nav aria-label="Trackers" className="flex min-w-0 gap-1 overflow-x-auto">
          {tabs?.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={t.id === currentId ? 'page' : undefined}
              onClick={() => go(t.id)}
              className={cn(
                'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5',
                t.id === currentId ? 'font-bold shadow-[inset_0_-3px_0_var(--cc-teal)]' : 'text-[var(--cc-mute)] hover:text-[var(--cc-ink)]',
              )}
            >
              {t.name}
              {!t.everyone ? <Lock className="h-3.5 w-3.5" aria-label="Only for chosen people" /> : null}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setMaking(true)}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 font-semibold text-[var(--cc-num)] hover:bg-[var(--cc-sky)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> New tracker
        </button>
        {(tabs?.length ?? 0) > 1 ? (
          <button type="button" onClick={() => setOrdering(true)} className="ml-auto h-11 shrink-0 whitespace-nowrap px-3 text-[var(--cc-mute)] hover:text-[var(--cc-ink)]">
            Change order
          </button>
        ) : null}
      </div>

      {error && !tabs ? (
        <div>
          <Empty>{error}</Empty>
          <button type="button" className={cn(quietButton, 'mt-3')} onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : !tabs ? (
        <Empty>Loading your trackers…</Empty>
      ) : current ? (
        <TrackerView
          key={`${current.id}${showDue ? '-due' : ''}`}
          id={current.id}
          me={me}
          rowId={rowId}
          showDue={showDue}
          onOpenRow={openRow}
          onTabsChanged={load}
          onGone={gone}
        />
      ) : asked ? (
        <div>
          <Empty>This tracker was deleted, or it is not shared with you.</Empty>
          <button type="button" className={cn(quietButton, 'mt-3')} onClick={gone}>
            Show my trackers
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--cc-card)] p-8">
          <h2 className="text-lg font-bold">Make your first tracker</h2>
          <p className="mt-2 max-w-prose text-[var(--cc-mute)]">
            A tracker is a list with your own columns: who does it, for which home, the status, the due date. StayIV reminds people before something is due.
          </p>
          <button type="button" className={cn(primaryButton, 'mt-5')} onClick={() => setMaking(true)}>
            New tracker
          </button>
        </div>
      )}

      {making ? (
        <NewTracker
          onClose={() => setMaking(false)}
          onMade={(id) => {
            setMaking(false);
            void load().then(() => go(id));
          }}
        />
      ) : null}
      {ordering && tabs ? (
        <OrderTrackers
          tabs={tabs}
          onClose={() => setOrdering(false)}
          onSave={(ids) => {
            setTabs(ids.map((id) => tabs.find((t) => t.id === id)!));
            trackersApi.order(ids).catch((e) => {
              toast.error(errorMessage(e, 'The order was not saved.'));
              void load();
            });
          }}
        />
      ) : null}
    </div>
  );
}

export default function TrackersPage() {
  return (
    <Suspense>
      <TrackersContent />
    </Suspense>
  );
}
