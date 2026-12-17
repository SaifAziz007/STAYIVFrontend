'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { StatCard, StatusPill, Tabs } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { recordsApi } from '@/lib/ops-api';
import { ago, num, titleCase } from '@/components/ops/format';

const KINDS = ['rental_agreement', 'id_verification', 'pet_waiver', 'pool_waiver', 'guest_registration', 'damage_waiver', 'vehicle_registration'];

export default function FormsPage() {
  const [tab, setTab] = useState<'requests' | 'templates'>('requests');
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => { setTab('templates'); setEdit({}); }}><Plus /> New form</Button>, []);
  usePageHeader({ title: 'Forms', description: 'Forms load automatically per property and are sent through the guest portal — see what is signed and what is still pending', actions });
  const { data: st } = useLoad(() => recordsApi.aggregate('form-requests', { groupBy: 'status' }), [tick]);
  const n = (s: string) => st?.groups.find((g: any) => g.status === s)?.count ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Signed" value={num(n('signed'))} />
        <StatCard label="Viewed, not signed" value={num(n('viewed'))} tone={n('viewed') ? 'amber' : undefined} />
        <StatCard label="Not opened" value={num(n('pending'))} />
        <StatCard label="Expired" value={num(n('expired'))} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'requests', label: 'Sent to guests' }, { value: 'templates', label: 'Templates' }]} />
      {tab === 'requests' ? (
        <RecordsView
          resource="form-requests"
          reloadKey={tick}
          searchPlaceholder="Search guest, property, form…"
          defaultSort={{ field: 'sentAt', order: 'desc' }}
          filters={[
            { key: 'status', label: 'Status', options: ['pending', 'viewed', 'signed', 'expired'].map((v) => ({ value: v, label: titleCase(v) })) },
            { key: 'templateName', label: 'Form', format: (v) => v },
            { key: 'propertyName', label: 'Property', format: (v) => v },
          ]}
          columns={[
            { key: 'guestName', header: 'Guest', render: (r) => <span className="font-medium">{r.guestName}</span> },
            { key: 'propertyName', header: 'Property' },
            { key: 'templateName', header: 'Form' },
            { key: 'sentAt', header: 'Sent', sortable: true, render: (r) => <span className="text-xs text-gray-500">{ago(r.sentAt)} via {r.via}</span> },
            { key: 'signedAt', header: 'Signed', sortable: true, render: (r) => (r.signedAt ? <span className="text-xs">{ago(r.signedAt)} · {r.signatureName}</span> : '—') },
            { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
          ]}
        />
      ) : (
        <RecordsView
          resource="form-templates"
          reloadKey={tick}
          onRowClick={setEdit}
          searchPlaceholder="Search templates…"
          filters={[{ key: 'kind', label: 'Type', options: KINDS.map((k) => ({ value: k, label: titleCase(k) })) }]}
          columns={[
            { key: 'name', header: 'Form', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500 line-clamp-1">{r.description}</div></div> },
            { key: 'kind', header: 'Type', render: (r) => titleCase(r.kind) },
            { key: 'propertyIds', header: 'Properties', render: (r) => (r.propertyIds?.length ? `${r.propertyIds.length} properties` : 'All properties') },
            { key: 'autoSend', header: 'Auto-send', render: (r) => (r.autoSend ? 'On booking' : 'Manual') },
            { key: 'active', header: 'Status', render: (r) => <StatusPill value={r.active ? 'active' : 'disabled'} label={r.active ? 'Active' : 'Off'} /> },
          ]}
        />
      )}
      <RecordFormDrawer resource="form-templates" record={edit} title={edit?.id ? 'Edit form' : 'New form'} defaults={{ autoSend: true, active: true }}
        onClose={() => setEdit(null)} onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'kind', label: 'Type', type: 'select', options: KINDS, required: true },
          { key: 'description', label: 'Short description', wide: true },
          { key: 'body', label: 'Agreement text', type: 'textarea' },
          { key: 'autoSend', label: 'Send automatically on booking', type: 'boolean' },
          { key: 'active', label: 'Active', type: 'boolean' },
        ]} />
    </div>
  );
}
