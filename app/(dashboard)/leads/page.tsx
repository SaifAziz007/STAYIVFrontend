'use client';

import { useMemo, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { ActionButton, CopyButton, Drawer, Field, StatCard, StatusPill, TextArea } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { ago, compactMoney, num, titleCase } from '@/components/ops/format';

const KINDS = ['property_owner', 'str_operator', 'investor', 'realtor', 'corporate_travel', 'cleaning_company', 'property_manager'];
const STATUSES = ['new', 'saved', 'contacted', 'qualified', 'won', 'lost'];

export default function LeadsPage() {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<any | null>(null);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add lead</Button>, []);
  usePageHeader({ title: 'Leads', description: 'Property owners and STR operators to win — filter by market, portfolio size, rating and fit', actions });
  const { data: kinds } = useLoad(() => recordsApi.aggregate('leads', { groupBy: 'kind' }), [tick]);
  const { data: statuses } = useLoad(() => recordsApi.aggregate('leads', { groupBy: 'status' }), [tick]);
  const k = (v: string) => kinds?.groups.find((g: any) => g.kind === v)?.count ?? 0;
  const s = (v: string) => statuses?.groups.find((g: any) => g.status === v)?.count ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Property owners" value={num(k('property_owner'))} />
        <StatCard label="STR operators" value={num(k('str_operator'))} />
        <StatCard label="New" value={num(s('new'))} />
        <StatCard label="In conversation" value={num(s('contacted') + s('qualified'))} />
        <StatCard label="Won" value={num(s('won'))} />
      </div>
      <RecordsView
        resource="leads"
        reloadKey={tick}
        onRowClick={setOpen}
        searchPlaceholder="Search name, company, city, notes…"
        defaultSort={{ field: 'score', order: 'desc' }}
        filters={[
          { key: 'kind', label: 'Type', options: KINDS.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'status', label: 'Stage', options: STATUSES.map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'market', label: 'Market', format: (v) => v },
          { key: 'propertiesCount_from', label: 'Portfolio', options: [{ value: '1', label: '1+ listings' }, { value: '5', label: '5+ listings' }, { value: '10', label: '10+ listings' }, { value: '25', label: '25+ listings' }] },
          { key: 'selfManaged', label: 'Self-managed', options: [{ value: 'true', label: 'Self-managed' }, { value: 'false', label: 'Has a manager' }] },
          { key: 'avgRating_to', label: 'Rating', options: [{ value: '4.6', label: 'Below 4.7★ (room to improve)' }] },
          { key: 'source', label: 'Source' },
        ]}
        columns={[
          { key: 'name', header: 'Lead', sortable: true, render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{[r.title, r.company].filter(Boolean).join(' · ')}</div></div> },
          { key: 'kind', header: 'Type', render: (r) => titleCase(r.kind) },
          { key: 'market', header: 'Market', render: (r) => r.market ?? r.city },
          { key: 'propertiesCount', header: 'Listings', align: 'right', sortable: true },
          { key: 'avgRating', header: 'Rating', align: 'right', render: (r) => (r.avgRating ? `${r.avgRating}★` : '—') },
          { key: 'estAnnualRevenue', header: 'Est. revenue', align: 'right', sortable: true, render: (r) => compactMoney(r.estAnnualRevenue) },
          { key: 'score', header: 'Fit', align: 'right', sortable: true, render: (r) => <span className={r.score >= 75 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : ''}>{r.score}</span> },
          { key: 'status', header: 'Stage', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      {open && <LeadDrawer lead={open} onClose={() => setOpen(null)} onEdit={() => { setEdit(open); setOpen(null); }} onChanged={() => setTick((t) => t + 1)} />}
      <RecordFormDrawer resource="leads" record={edit} title={edit?.id ? 'Edit lead' : 'Add lead'} defaults={{ status: 'new', score: 50 }}
        onClose={() => setEdit(null)} onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'kind', label: 'Type', type: 'select', options: KINDS, required: true },
          { key: 'company', label: 'Company' },
          { key: 'market', label: 'Market' },
          { key: 'city', label: 'City' },
          { key: 'state', label: 'State' },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Phone' },
          { key: 'propertiesCount', label: 'Listings', type: 'number' },
          { key: 'score', label: 'Fit score (0–100)', type: 'number' },
          { key: 'status', label: 'Stage', type: 'select', options: STATUSES },
          { key: 'tags', label: 'Tags', type: 'tags' },
          { key: 'notes', label: 'Notes', type: 'textarea' },
        ]} />
    </div>
  );
}

function LeadDrawer({ lead, onClose, onEdit, onChanged }: { lead: any; onClose: () => void; onEdit: () => void; onChanged: () => void }) {
  const [draft, setDraft] = useState('');
  return (
    <Drawer open onClose={onClose} title={lead.name} subtitle={`${titleCase(lead.kind)} · ${lead.market ?? lead.city ?? ''}`}
      footer={<>
        <Button variant="outline" size="sm" className="mr-auto" onClick={onEdit}>Edit</Button>
        <ActionButton onClick={async () => { await recordsApi.update('leads', lead.id, { status: 'lost' }); onChanged(); onClose(); }}>Mark lost</ActionButton>
        <ActionButton variant="default" onClick={async () => { await recordsApi.update('leads', lead.id, { status: 'contacted', lastContactedAt: new Date().toISOString() }); toast.success('Marked contacted'); onChanged(); onClose(); }}>Mark contacted</ActionButton>
      </>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Company">{lead.company ?? '—'}</Field>
        <Field label="Listings">{lead.propertiesCount ?? '—'}</Field>
        <Field label="Avg rating">{lead.avgRating ? `${lead.avgRating}★` : '—'}</Field>
        <Field label="Est. revenue">{compactMoney(lead.estAnnualRevenue)}</Field>
        <Field label="Self-managed">{lead.selfManaged == null ? '—' : lead.selfManaged ? 'Yes' : 'No'}</Field>
        <Field label="Fit score">{lead.score}</Field>
        <Field label="Email">{lead.email ?? '—'}</Field>
        <Field label="Phone">{lead.phone ?? '—'}</Field>
        <Field label="Last contacted">{lead.lastContactedAt ? ago(lead.lastContactedAt) : 'Never'}</Field>
      </div>
      {lead.tags?.length > 0 && <div className="flex flex-wrap gap-1">{lead.tags.map((t: string) => <StatusPill key={t} value="normal" label={t} />)}</div>}
      {lead.notes && <Field label="Notes">{lead.notes}</Field>}
      {lead.listingUrl && <Field label="Listing"><a className="text-blue-600 hover:underline" href={lead.listingUrl} target="_blank" rel="noreferrer">{lead.listingUrl}</a></Field>}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">Outreach email</span>
          <ActionButton onClick={async () => { const r = await opsApi.leadOutreach(lead.id); setDraft(r.draft); }}><Sparkles /> Draft with AI</ActionButton>
        </div>
        <TextArea rows={9} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Draft a personalised first email…" />
        {draft && <div className="flex justify-end gap-2"><CopyButton text={draft} />{lead.email && <a className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted" href={`mailto:${lead.email}?subject=${encodeURIComponent(draft.match(/^Subject:\s*(.*)$/m)?.[1] ?? 'Hello')}&body=${encodeURIComponent(draft.replace(/^Subject:.*\n+/m, ''))}`}>Open in email</a>}</div>}
      </div>
    </Drawer>
  );
}
