'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarPlus, CheckCircle2, ExternalLink, RotateCcw, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { AddButton } from '@/components/ops/add-entry';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { ActionButton, CopyButton, Drawer, Field, StatCard, StatusPill } from '@/components/ops/ui';
import { WorkBar } from '@/components/teamwork/work-bar';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { date, money, num, titleCase } from '@/components/ops/format';

const STATUSES = ['scheduled', 'in_progress', 'submitted', 'flagged', 'approved'];
const cleanerLink = (token: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/clean/${token}`;

export default function TurnoversPage() {
  return <Suspense><Turnovers /></Suspense>;
}

function Turnovers() {
  const [tick, setTick] = useState(0);
  const [openId, setOpenId] = useState<string | null>(useSearchParams().get('id'));
  const actions = useMemo(() => (
    <div className="flex flex-wrap items-center gap-2">
    <ActionButton onClick={async () => { const r = await opsApi.generateCleaning(14); toast.success(r.created ? `Scheduled ${r.created} turnover(s)` : 'Every checkout in the next 14 days already has a cleaning'); setTick((t) => t + 1); }}>
      <CalendarPlus /> Schedule from checkouts
    </ActionButton>
    <AddButton kind="turnover" onAdded={() => setTick((t) => t + 1)} />
    </div>
  ), []);
  usePageHeader({ title: 'Turnovers', description: 'Each checkout gets a cleaning with a link for the cleaner to upload photos; AI checks them against the property standard', actions });

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const { data: todayStats } = useLoad(() => recordsApi.aggregate('cleaning-tasks', { groupBy: 'status', scheduledFor_from: today.toISOString(), scheduledFor_to: tomorrow.toISOString() }), [tick]);
  const { data: flagged } = useLoad(() => recordsApi.list('cleaning-tasks', { status: 'flagged', limit: 1 }), [tick]);
  const t = (s: string) => todayStats?.groups.find((g: any) => g.status === s)?.count ?? 0;
  const todayTotal = todayStats?.groups.reduce((a: number, g: any) => a + g.count, 0) ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Cleanings today" value={num(todayTotal)} />
        <StatCard label="In progress" value={num(t('in_progress'))} />
        <StatCard label="Waiting for review" value={num(t('submitted'))} tone={t('submitted') ? 'amber' : undefined} />
        <StatCard label="Approved today" value={num(t('approved'))} />
        <StatCard label="Flagged by AI" value={num(flagged?.total)} tone={flagged?.total ? 'red' : undefined} sub="all open" />
      </div>
      <RecordsView
        resource="cleaning-tasks"
        reloadKey={tick}
        onRowClick={(r) => setOpenId(r.id)}
        searchPlaceholder="Search property, guest, cleaner…"
        defaultSort={{ field: 'scheduledFor', order: 'asc' }}
        base={{ scheduledFor_from: new Date(today.getTime() - 3 * 86_400_000).toISOString() }}
        filters={[
          { key: 'status', label: 'Status', options: STATUSES.map((s) => ({ value: s, label: titleCase(s) })) },
          { key: 'cleanerName', label: 'Cleaner', format: (v) => v },
          { key: 'propertyName', label: 'Property', format: (v) => v },
        ]}
        rowClassName={(r) => (r.status === 'flagged' ? 'bg-red-50/40 dark:bg-red-950/10' : undefined)}
        columns={[
          { key: 'scheduledFor', header: 'When', sortable: true, render: (r) => <div><div className="font-medium">{date(r.scheduledFor)}</div><div className="text-xs text-gray-500">due {new Date(r.dueBy ?? r.scheduledFor).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div></div> },
          { key: 'propertyName', header: 'Property', sortable: true, render: (r) => <div><div>{r.propertyName}</div>{r.notes && <div className="text-xs text-amber-700 dark:text-amber-400 line-clamp-1">{r.notes}</div>}</div> },
          { key: 'cleanerName', header: 'Cleaner', render: (r) => r.cleanerName ?? <span className="text-gray-400">Unassigned</span> },
          { key: 'nextGuestName', header: 'Next guest', render: (r) => r.nextGuestName ?? <span className="text-gray-400">—</span> },
          { key: 'aiSummary', header: 'AI inspection', className: 'max-w-sm', render: (r) => r.aiSummary ? <span className={`text-xs ${r.flagsCount ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{r.flagsCount ? <TriangleAlert className="mr-1 inline h-3.5 w-3.5" /> : <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />}{r.aiSummary}</span> : <span className="text-xs text-gray-400">Waiting for photos</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
          { key: '_a', header: '', align: 'right', render: (r) => <CopyButton text={cleanerLink(r.uploadToken)} label="Cleaner link" /> },
        ]}
      />
      {openId && <TaskDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => setTick((x) => x + 1)} />}
    </div>
  );
}

function TaskDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data: task, reload } = useLoad<any>(() => opsApi.cleaningTask(id), [id]);
  const rooms = useMemo(() => [...new Set(((task?.checklist as any[]) ?? []).map((c) => c.room))], [task]);
  if (!task) return <Drawer open onClose={onClose} title="Loading…"><div className="h-40 animate-pulse rounded-lg bg-gray-50 dark:bg-muted/30" /></Drawer>;
  const review = async (action: 'approve' | 'reclean') => { await opsApi.reviewCleaning(task.id, action); toast.success(action === 'approve' ? 'Cleaning approved' : 'Re-clean requested'); reload(); onChanged(); };
  return (
    <Drawer open onClose={onClose} width="max-w-3xl" title={task.propertyName} subtitle={`${date(task.scheduledFor, true)} · ${task.cleanerName ?? 'Unassigned'} · ${titleCase(task.type)}`}
      footer={<>
        <a href={`/clean/${task.uploadToken}`} target="_blank" rel="noreferrer" className="mr-auto inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /> Open cleaner view</a>
        <CopyButton text={cleanerLink(task.uploadToken)} label="Copy cleaner link" />
        {['submitted', 'flagged', 'in_progress'].includes(task.status) && <ActionButton onClick={() => review('reclean')}><RotateCcw /> Request re-clean</ActionButton>}
        {task.status !== 'approved' && <ActionButton variant="default" onClick={() => review('approve')}><CheckCircle2 /> Approve</ActionButton>}
      </>}>
      <WorkBar type="cleaning" id={task.id} about={task.propertyName} />
      <div className="grid grid-cols-4 gap-3">
        <Field label="Status"><StatusPill value={task.status} /></Field>
        <Field label="Guest out">{task.guestName ?? '—'}</Field>
        <Field label="Next guest">{task.nextGuestName ?? '—'}</Field>
        <Field label="Pay">{money(task.pay)}</Field>
      </div>
      {task.aiSummary && (
        <div className={`rounded-lg border p-3 text-sm ${task.flagsCount ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200' : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'}`}>
          <div className="font-medium">AI inspection</div>
          <div>{task.aiSummary}</div>
        </div>
      )}
      <div className="space-y-3">
        {rooms.map((room) => {
          const items = (task.checklist as any[]).filter((c) => c.room === room);
          const photos = (task.photos ?? []).filter((p: any) => p.room === room);
          return (
            <div key={room} className="rounded-lg border border-gray-200 dark:border-border p-3">
              <div className="mb-2 flex items-center justify-between"><span className="font-medium text-sm">{room}</span>{photos.some((p: any) => p.aiStatus === 'flag') ? <StatusPill value="flagged" /> : photos.length ? <StatusPill value="approved" label="Pass" /> : <StatusPill value="pending" label="No photo" />}</div>
              <div className="flex gap-3">
                {photos.map((p: any) => <img key={p.id} src={p.data ?? p.imageUrl} alt={p.caption ?? room} className="h-24 w-32 rounded-md border object-cover" />)}
                <ul className="flex-1 space-y-1 text-sm">
                  {items.map((c) => (
                    <li key={c.item} className="flex items-center justify-between gap-2">
                      <span>{c.item}</span>
                      <span className={`tabular-nums ${c.counted != null && c.counted < c.expected ? 'font-semibold text-red-600' : 'text-gray-500'}`}>{c.counted ?? '–'} / {c.expected}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {photos.flatMap((p: any) => (p.aiFindings ?? []).filter((f: any) => f.expected != null)).map((f: any, i: number) => <p key={i} className="mt-2 text-xs text-red-700 dark:text-red-400">⚠ {f.note}</p>)}
            </div>
          );
        })}
      </div>
    </Drawer>
  );
}
