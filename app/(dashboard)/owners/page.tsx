'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { DataTable, Drawer, Field, StatCard, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { ago, date, money, titleCase } from '@/components/ops/format';

const OWNER_FIELDS = [
  { key: 'name', label: 'Name', required: true },
  { key: 'company', label: 'Company' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'managementFeePct', label: 'Management fee %', type: 'number' as const },
  { key: 'feeBase', label: 'Percentage is taken from', type: 'select' as const, options: ['gross', 'after_channel_fees', 'accommodation'] },
  { key: 'feePerHome', label: 'Fixed fee per home and month', type: 'number' as const },
  { key: 'feePerStay', label: 'Fixed fee per stay', type: 'number' as const },
  { key: 'approvalLimit', label: 'Ask the owner about costs above', type: 'number' as const },
  { key: 'reserve', label: 'Keep back for repairs', type: 'number' as const },
  { key: 'payoutMethod', label: 'Payout method', type: 'select' as const, options: ['ach', 'check', 'wire'] },
  { key: 'payoutDay', label: 'Payout day of month', type: 'number' as const },
  { key: 'status', label: 'Status', type: 'select' as const, options: ['onboarding', 'active', 'paused', 'offboarded'] },
  { key: 'contractStart', label: 'Contract start', type: 'date' as const },
  { key: 'contractEnd', label: 'Contract end', type: 'date' as const },
  { key: 'portalAccess', label: 'Owner portal access', type: 'boolean' as const },
  { key: 'preferences', label: 'Reporting & approval preferences', type: 'textarea' as const },
  { key: 'notes', label: 'Notes', type: 'textarea' as const },
];

export default function OwnersPage() {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<any | null>(null);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add owner</Button>, []);
  usePageHeader({ title: 'Owners', description: 'Everything about each owner: properties, contract, earnings, approvals and communication', actions });
  return (
    <>
      <RecordsView
        resource="owners"
        reloadKey={tick}
        onRowClick={setOpen}
        searchPlaceholder="Search owner, company, email…"
        defaultSort={{ field: 'name', order: 'asc' }}
        filters={[{ key: 'status', label: 'Status', options: ['onboarding', 'active', 'paused', 'offboarded'].map((s) => ({ value: s, label: titleCase(s) })) }, { key: 'payoutMethod', label: 'Payout' }]}
        columns={[
          { key: 'name', header: 'Owner', sortable: true, render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{r.company ?? r.email}</div></div> },
          { key: 'managementFeePct', header: 'Fee', align: 'right', render: (r) => `${r.managementFeePct}%` },
          { key: 'payoutMethod', header: 'Payout', render: (r) => (r.payoutMethod ? `${r.payoutMethod.toUpperCase()}${r.payoutDay ? ` · day ${r.payoutDay}` : ''}` : '—') },
          { key: 'contractEnd', header: 'Contract ends', sortable: true, render: (r) => date(r.contractEnd) },
          { key: 'portalAccess', header: 'Portal', render: (r) => (r.portalAccess ? 'Yes' : 'No') },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      {open && <OwnerDrawer owner={open} onClose={() => setOpen(null)} onEdit={() => { setEdit(open); setOpen(null); }} />}
      <RecordFormDrawer resource="owners" record={edit} title={edit?.id ? 'Edit owner' : 'Add owner'} fields={OWNER_FIELDS} defaults={{ managementFeePct: 20, feeBase: 'after_channel_fees', status: 'onboarding' }}
        onClose={() => setEdit(null)} onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }} />
    </>
  );
}

function OwnerDrawer({ owner, onClose, onEdit }: { owner: any; onClose: () => void; onEdit: () => void }) {
  const lastMonth = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); })();
  const { data: props } = useLoad(() => recordsApi.list('properties', { ownerId: owner.id, limit: 50 }), [owner.id]);
  const { data: acts } = useLoad(() => recordsApi.list('owner-activities', { ownerId: owner.id, sort: 'occurredAt', order: 'desc', limit: 15 }), [owner.id]);
  const { data: ytd } = useLoad<any>(() => opsApi.accounting({ ownerId: owner.id, from: new Date(new Date().getFullYear(), 0, 1).toISOString(), to: new Date().toISOString() }), [owner.id]);
  const propName = (p: any) => { try { return JSON.parse(p.hospitableRawData ?? '{}').name ?? p.id; } catch { return p.id; } };
  return (
    <Drawer open onClose={onClose} width="max-w-3xl" title={owner.name} subtitle={[owner.company, owner.email, owner.phone].filter(Boolean).join(' · ')}
      footer={<><Link href={`/accounting/owners?owner=${owner.id}`} className="mr-auto text-sm text-blue-600 hover:underline">Statements</Link><Button variant="outline" size="sm" onClick={onEdit}>Edit owner</Button></>}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Gross YTD" value={money(ytd?.totals?.gross)} />
        <StatCard label="Net YTD" value={money(ytd?.totals?.net)} />
        <StatCard label="Mgmt fees YTD" value={money(ytd?.totals?.managementFees)} />
        <StatCard label="Paid out YTD" value={money(Math.abs(ytd?.totals?.ownerPayouts ?? 0))} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Status"><StatusPill value={owner.status} /></Field>
        <Field label="Management fee">{owner.managementFeePct}%</Field>
        <Field label="Payout">{owner.payoutMethod?.toUpperCase() ?? '—'}{owner.payoutDay ? `, day ${owner.payoutDay}` : ''}</Field>
        <Field label="Contract">{date(owner.contractStart)} → {date(owner.contractEnd)}</Field>
        <Field label="Owner portal">{owner.portalAccess ? 'Enabled' : 'Off'}</Field>
        <Field label="Last month">{lastMonth}</Field>
      </div>
      {owner.preferences && <Field label="Preferences">{owner.preferences}</Field>}
      {owner.notes && <Field label="Notes">{owner.notes}</Field>}
      <Field label={`Properties (${props?.total ?? 0})`}>
        <div className="flex flex-wrap gap-1.5">{(props?.data ?? []).map((p: any) => <span key={p.id} className="rounded-md border px-2 py-0.5 text-xs">{propName(p)}</span>)}</div>
      </Field>
      <div>
        <div className="mb-2 text-xs font-medium text-gray-500">Recent activity</div>
        <DataTable rows={acts?.data ?? []} columns={[
          { key: 'occurredAt', header: 'When', render: (r: any) => <span className="text-xs text-gray-500">{ago(r.occurredAt)}</span> },
          { key: 'title', header: 'Activity', render: (r: any) => <div><div className="font-medium">{r.title}</div><div className="text-xs text-gray-500">{titleCase(r.type)}{r.propertyName ? ` · ${r.propertyName}` : ''}</div></div> },
          { key: 'amount', header: '', align: 'right', render: (r: any) => (r.amount != null ? money(r.amount) : '') },
          { key: 'status', header: '', render: (r: any) => <StatusPill value={r.status} /> },
        ]} />
      </div>
    </Drawer>
  );
}
