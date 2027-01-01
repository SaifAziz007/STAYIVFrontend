'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Empty, Panel, primaryButton, THEME } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { ForYou } from '@/components/teamwork/for-you';
import { onWorkChange, teamworkApi, type MyWork } from '@/lib/teamwork-api';
import { cn } from '@/lib/utils';

const REFRESH_MS = 60_000;

function ForYouView() {
  const router = useRouter();
  // Notifications link here with the item to open.
  const openKey = useSearchParams().get('item');
  const [data, setData] = useState<MyWork | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  usePageHeader({ title: 'For you', description: 'What the team needs from you, and what you are waiting on' });

  const load = useCallback(async () => {
    try {
      setData(await teamworkApi.mine());
      setNow(Date.now());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    const stop = onWorkChange(refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      stop();
    };
  }, [load]);

  return (
    <div className={cn(THEME, 'mx-auto max-w-[1400px] pb-10 text-[15px] leading-normal text-[var(--cc-ink)]')}>
      {data ? (
        <ForYou
          data={data}
          now={now}
          full
          openKey={openKey}
          onOpenKey={(key) => router.replace(key ? `/for-you?item=${encodeURIComponent(key)}` : '/for-you', { scroll: false })}
        />
      ) : failed ? (
        <Panel title="Your list did not load">
          <Empty>The server did not answer. Check that it is running, then try again.</Empty>
          <button type="button" onClick={() => void load()} className={`${primaryButton} mt-4 self-start`}>Try again</button>
        </Panel>
      ) : (
        <div aria-busy="true" aria-label="Loading your list" className="h-96 animate-pulse rounded-2xl bg-gray-100 motion-reduce:animate-none dark:bg-muted" />
      )}
    </div>
  );
}

export default function ForYouPage() {
  return (
    <Suspense>
      <ForYouView />
    </Suspense>
  );
}
