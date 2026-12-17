'use client';

import { useEffect, useState } from 'react';
import { Camera, Clock, MapPin } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { authApi, type User } from '@/lib/auth';
import { StatusPill, Tabs } from '@/components/ops/ui';
import { useRecords } from '@/components/ops/use-records';
import { date, money } from '@/components/ops/format';

/** The cleaner's own day: today's turnovers first, each opening the photo upload flow. */
export default function CleanerAppPage() {
  usePageHeader({ title: 'My cleanings', description: 'Open a job, upload a photo per room and count the items — AI checks it against the property standard' });
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<'today' | 'upcoming' | 'done'>('today');
  useEffect(() => setUser(authApi.getUser()), []);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86_400_000);
  const q = tab === 'today'
    ? { scheduledFor_from: start.toISOString(), scheduledFor_to: end.toISOString() }
    : tab === 'upcoming'
      ? { scheduledFor_from: end.toISOString(), status: 'scheduled' }
      : { status: 'submitted,approved,flagged', scheduledFor_to: end.toISOString(), order: 'desc' };
  const list = useRecords('cleaning-tasks', { cleanerId: user?.id, sort: 'scheduledFor', order: 'asc', limit: 50, ...q }, !!user);
  const earned = list.rows.filter((r: any) => r.status === 'approved').reduce((a: number, r: any) => a + (r.pay ?? 0), 0);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'today', label: 'Today' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'done', label: 'Completed' }]} />
      {tab === 'done' && list.rows.length > 0 && <p className="text-sm text-gray-600">Approved pay on this page: <strong>{money(earned)}</strong></p>}
      {list.loading && !list.rows.length && <div className="h-32 animate-pulse rounded-xl bg-gray-50 dark:bg-muted/30" />}
      {!list.loading && !list.rows.length && <p className="py-10 text-center text-sm text-gray-500">No cleanings here.</p>}
      {list.rows.map((t: any) => (
        <a key={t.id} href={`/clean/${t.uploadToken}`} className="block rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card p-4 shadow-sm hover:border-blue-300">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold">{t.propertyName}</div>
              <div className="mt-1 flex flex-wrap gap-3 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{date(t.scheduledFor, true)}{t.dueBy ? ` · done by ${new Date(t.dueBy).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
                {t.nextGuestName && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />Next: {t.nextGuestName}</span>}
              </div>
              {t.notes && <div className="mt-2 text-xs text-amber-700 dark:text-amber-400">{t.notes}</div>}
              {t.aiSummary && <div className={`mt-2 text-xs ${t.flagsCount ? 'text-red-600' : 'text-emerald-600'}`}>{t.aiSummary}</div>}
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusPill value={t.status} />
              {t.pay != null && <span className="text-xs text-gray-500">{money(t.pay)}</span>}
              {['scheduled', 'in_progress', 'flagged'].includes(t.status) && <span className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white"><Camera className="h-3.5 w-3.5" />{t.status === 'scheduled' ? 'Start' : 'Continue'}</span>}
            </div>
          </div>
        </a>
      ))}
    </div>
  );
}
