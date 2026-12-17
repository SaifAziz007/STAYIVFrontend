'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { ActionButton, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { ago, date, money, titleCase } from '@/components/ops/format';

const TYPES = ['note', 'call', 'email', 'statement_sent', 'approval_request', 'maintenance_approval', 'contract', 'payout', 'meeting'];

export default function OwnerActivityPage() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const { data: owners } = useLoad(() => recordsApi.list('owners', { limit: 100, sort: 'name', order: 'asc' }), []);
  const ownerName = useMemo(() => new Map((owners?.data ?? []).map((o: any) => [o.id, o.name])), [owners]);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Log activity</Button>, []);
  usePageHeader({ title: 'Owner activity', description: 'Calls, approvals, statements and payouts — with approvals waiting on owners at the top', actions });
  return (
    <>
      <RecordsView
        resource="owner-activities"
        reloadKey={tick}
        onRowClick={setEdit}
        searchPlaceholder="Search activity…"
        defaultSort={{ field: 'occurredAt', order: 'desc' }}
        filters={[
          { key: 'status', label: 'Status', options: ['awaiting_owner', 'open', 'done'].map((s) => ({ value: s, label: titleCase(s) })) },
          { key: 'type', label: 'Type' },
          { key: 'ownerId', label: 'Owner', options: (owners?.data ?? []).map((o: any) => ({ value: o.id, label: o.name })) },
        ]}
        rowClassName={(r) => (r.status === 'awaiting_owner' ? 'bg-amber-50/40 dark:bg-amber-950/10' : undefined)}
        columns={[
          { key: 'occurredAt', header: 'When', sortable: true, render: (r) => <span className="text-xs text-gray-500">{ago(r.occurredAt)}</span> },
          { key: 'ownerId', header: 'Owner', render: (r) => <span className="font-medium">{ownerName.get(r.ownerId) ?? '—'}</span> },
          { key: 'title', header: 'Activity', render: (r) => <div><div>{r.title}</div><div className="text-xs text-gray-500">{titleCase(r.type)}{r.propertyName ? ` · ${r.propertyName}` : ''}</div></div> },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => (r.amount != null ? money(r.amount) : '—') },
          { key: 'dueAt', header: 'Due', render: (r) => date(r.dueAt) },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
          { key: '_a', header: '', align: 'right', render: (r) => (r.status !== 'done' ? <ActionButton onClick={async () => { await recordsApi.update('owner-activities', r.id, { status: 'done' }); toast.success('Marked done'); setTick((t) => t + 1); }}>{r.status === 'awaiting_owner' ? 'Owner approved' : 'Done'}</ActionButton> : null) },
        ]}
      />
      <RecordFormDrawer
        resource="owner-activities"
        record={edit}
        title={edit?.id ? 'Edit activity' : 'Log activity'}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        defaults={{ occurredAt: new Date().toISOString(), status: 'done' }}
        fields={[
          { key: 'ownerId', label: 'Owner', type: 'select', options: (owners?.data ?? []).map((o: any) => ({ value: o.id, label: o.name })), required: true },
          { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true },
          { key: 'title', label: 'Title', required: true, wide: true },
          { key: 'propertyName', label: 'Property' },
          { key: 'amount', label: 'Amount', type: 'number' },
          { key: 'status', label: 'Status', type: 'select', options: ['open', 'awaiting_owner', 'done'] },
          { key: 'dueAt', label: 'Due', type: 'date' },
          { key: 'body', label: 'Details', type: 'textarea' },
        ]}
      />
    </>
  );
}
