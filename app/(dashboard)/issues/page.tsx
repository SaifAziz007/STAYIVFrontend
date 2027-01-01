'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { WorkBar } from '@/components/teamwork/work-bar';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { RecordsView } from '@/components/ops/records-view';
import { StatCard, StatusPill } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { errorMessage, opsApi, recordsApi } from '@/lib/ops-api';
import { teamworkApi } from '@/lib/teamwork-api';
import { ago, date, money, num, titleCase } from '@/components/ops/format';

const CATEGORIES = ['plumbing', 'electrical', 'hvac', 'appliance', 'wifi', 'cleanliness', 'pest', 'noise', 'access', 'furniture', 'other'];
const SEVERITIES = ['urgent', 'high', 'medium', 'low'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const SEV_TONE: Record<string, string> = { urgent: 'critical', high: 'high', medium: 'pending', low: 'normal' };

export default function IssuesPage() {
  return <Suspense><Issues /></Suspense>;
}

function Issues() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  // Notifications and the For you page link straight to one issue.
  const linkedId = useSearchParams().get('id');
  useEffect(() => {
    if (linkedId) recordsApi.get('issues', linkedId).then(setEdit).catch((e) => toast.error(errorMessage(e, 'That issue did not open.')));
  }, [linkedId]);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> New issue</Button>, []);
  usePageHeader({ title: 'Maintenance & issues', description: 'Everything that needs fixing — from guest chats, reviews, cleaner reports and inspections. Assign it, track it, close it.', actions });
  const { data: team } = useLoad<any>(() => opsApi.team(), []);
  const { data: st } = useLoad(() => recordsApi.aggregate('issues', { groupBy: 'status' }), [tick]);
  const { data: sev } = useLoad(() => recordsApi.aggregate('issues', { groupBy: 'severity', status: 'open,in_progress' }), [tick]);
  const { data: unassigned } = useLoad(() => recordsApi.list('issues', { status: 'open,in_progress', assigneeId: 'null', limit: 1 }), [tick]);
  const count = (agg: any, k: string, v: string) => agg?.groups.find((g: any) => g[k] === v)?.count ?? 0;
  const members = (team?.members ?? []).filter((m: any) => m.isActive !== false);
  const assignees = members.map((m: any) => ({ value: m.id, label: `${m.name ?? m.email}${m.jobTitle ? ` · ${m.jobTitle}` : ''}` }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Open" value={num(count(st, 'status', 'open'))} />
        <StatCard label="In progress" value={num(count(st, 'status', 'in_progress'))} />
        <StatCard label="Urgent / high" value={num(count(sev, 'severity', 'urgent') + count(sev, 'severity', 'high'))} tone={count(sev, 'severity', 'urgent') ? 'red' : undefined} />
        <StatCard label="Unassigned" value={num(unassigned?.total ?? 0)} tone={unassigned?.total ? 'amber' : undefined} />
        <StatCard label="Resolved" value={num(count(st, 'status', 'resolved') + count(st, 'status', 'closed'))} />
      </div>
      <RecordsView
        resource="issues"
        reloadKey={tick}
        onRowClick={setEdit}
        searchPlaceholder="Search issue, guest, property, assignee…"
        defaultSort={{ field: 'createdAt', order: 'desc' }}
        filters={[
          { key: 'status', label: 'Status', options: STATUSES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'severity', label: 'Severity', options: SEVERITIES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'category', label: 'Category', options: CATEGORIES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'assigneeId', label: 'Assignee', options: [{ value: 'null', label: 'Unassigned' }, ...assignees] },
          { key: 'propertyName', label: 'Property', format: (v) => v },
          { key: 'source', label: 'Source', format: titleCase },
        ]}
        rowClassName={(r) => (r.severity === 'urgent' && ['open', 'in_progress'].includes(r.status) ? 'bg-red-50/60 dark:bg-red-950/20' : undefined)}
        columns={[
          { key: 'title', header: 'Issue', render: (r) => <div className="max-w-md"><div className="font-medium line-clamp-1">{r.title ?? r.openIssues ?? 'Issue'}</div><div className="text-xs text-gray-500 line-clamp-1">{r.description ?? r.openIssues}</div></div> },
          { key: 'propertyName', header: 'Property', render: (r) => <div><div>{r.propertyName ?? '—'}</div>{r.guestName && <div className="text-xs text-gray-500">{r.guestName}</div>}</div> },
          { key: 'category', header: 'Category', render: (r) => (r.category ? titleCase(r.category) : '—') },
          { key: 'severity', header: 'Severity', render: (r) => (r.severity ? <StatusPill value={SEV_TONE[r.severity] ?? 'normal'} label={titleCase(r.severity)} /> : '—') },
          { key: 'assigneeName', header: 'Assignee', render: (r) => r.assigneeName ?? <span className="text-amber-600 text-xs">Unassigned</span> },
          { key: 'source', header: 'Source', render: (r) => <span className="text-xs text-gray-500">{titleCase(r.source ?? 'manual')}</span> },
          { key: 'createdAt', header: 'Reported', sortable: true, render: (r) => <span className="text-xs text-gray-500">{ago(r.createdAt)}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      <RecordFormDrawer
        resource="issues"
        record={edit}
        title={edit?.id ? (edit.title ?? 'Issue') : 'New issue'}
        defaults={{ status: 'open', severity: 'medium', source: 'manual', category: 'other' }}
        onClose={() => setEdit(null)}
        onSaved={async (saved) => {
          const isNew = !edit?.id;
          setEdit(null);
          // Tell the person who was given the new issue.
          if (isNew && saved?.assigneeId) await teamworkApi.assign({ subjectType: 'issue', subjectId: saved.id, toId: saved.assigneeId }).catch((e) => toast.error(errorMessage(e, 'Saved, but the person was not told.')));
          toast.success('Saved');
          setTick((t) => t + 1);
        }}
        extra={edit?.id ? (
          <>
          <WorkBar key={edit.id} type="issue" id={edit.id} about={edit.title ?? 'Issue'} onChange={() => setTick((t) => t + 1)} />
          <div className="flex flex-wrap items-center gap-3 rounded-md bg-gray-50 dark:bg-muted/40 p-3 text-xs text-gray-600 dark:text-gray-400">
            <Wrench className="h-4 w-4" />
            <span>Reported {date(edit.createdAt)} via {titleCase(edit.source ?? 'manual')}</span>
            {edit.reservationCode && <span>Reservation {edit.reservationCode}</span>}
            {edit.cost ? <span>Cost {money(edit.cost)}</span> : null}
            {edit.conversationId && <Link className="text-blue-600 hover:underline" href={`/chats/conversation/${encodeURIComponent(edit.conversationId)}`}>Open guest chat</Link>}
          </div>
          </>
        ) : undefined}
        fields={[
          { key: 'title', label: 'Title', required: true, wide: true },
          { key: 'description', label: 'Details', type: 'textarea' },
          { key: 'category', label: 'Category', type: 'select', options: CATEGORIES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'severity', label: 'Severity', type: 'select', options: SEVERITIES.map((v) => ({ value: v, label: titleCase(v) })) },
          // An existing issue is handed over with the Assign button, which also tells the person.
          ...(edit?.id ? [] : [{ key: 'assigneeId', label: 'Assign to', type: 'select' as const, options: assignees }]),
          { key: 'status', label: 'Status', type: 'select', options: STATUSES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'propertyName', label: 'Property' },
          { key: 'dueAt', label: 'Due', type: 'date' },
          { key: 'cost', label: 'Repair cost ($)', type: 'number' },
          { key: 'resolutionNote', label: 'Resolution note', wide: true },
        ]}
      />
    </div>
  );
}
