'use client';

import { useMemo, useState } from 'react';
import { CalendarSearch, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, Drawer, Field, StatCard, StatusPill, TextArea } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { recordsApi } from '@/lib/ops-api';
import { date, money, num, titleCase } from '@/components/ops/format';

export default function UpsellsPage() {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<any | null>(null);
  const actions = useMemo(() => (
    <ActionButton variant="default" onClick={async () => { const r = await opsApi.scanUpsells(30); toast.success(r.created ? `Found ${r.created} new opportunities` : 'No new opportunities in the next 30 days'); setTick((t) => t + 1); }}>
      <CalendarSearch /> Scan calendar
    </ActionButton>
  ), []);
  usePageHeader({ title: 'Upsell opportunities', description: 'Gap nights, early check-ins, late checkouts and add-ons found in the calendar and in chats — each with a drafted message', actions });
  const { data: stats } = useLoad(() => recordsApi.aggregate('upsells', { groupBy: 'status', sum: 'revenue,suggestedPrice' }), [tick]);
  const by = (s: string) => stats?.groups.find((g: any) => g.status === s);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Open opportunities" value={num(by('suggested')?.count)} sub={`${money(by('suggested')?.sum?.suggestedPrice)} potential`} />
        <StatCard label="Sent" value={num(by('sent')?.count)} />
        <StatCard label="Accepted" value={num(by('accepted')?.count)} sub={`${money(by('accepted')?.sum?.revenue)} earned`} />
        <StatCard label="Conversion" value={(() => { const a = by('accepted')?.count ?? 0; const d = (by('declined')?.count ?? 0) + (by('expired')?.count ?? 0); return a + d ? `${Math.round((a / (a + d)) * 100)}%` : '—'; })()} sub="accepted ÷ answered" />
      </div>
      <RecordsView
        resource="upsells"
        reloadKey={tick}
        onRowClick={setOpen}
        searchPlaceholder="Search guest or property…"
        defaultSort={{ field: 'createdAt', order: 'desc' }}
        filters={[
          { key: 'status', label: 'Status', options: ['suggested', 'sent', 'accepted', 'declined', 'expired'].map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'type', label: 'Type' },
          { key: 'source', label: 'Found in' },
          { key: 'propertyName', label: 'Property', format: (v) => v },
        ]}
        columns={[
          { key: 'type', header: 'Opportunity', render: (r) => <div><div className="font-medium">{r.title}</div><div className="text-xs text-gray-500">{titleCase(r.type)} · from {r.source ?? 'manual'}</div></div> },
          { key: 'guestName', header: 'Guest', render: (r) => <div><div>{r.guestName ?? '—'}</div><div className="text-xs text-gray-500">{r.propertyName}</div></div> },
          { key: 'reason', header: 'Why', className: 'max-w-xs', render: (r) => <span className="text-xs text-gray-600 dark:text-muted-foreground line-clamp-2">{r.reason}</span> },
          { key: 'suggestedPrice', header: 'Price', align: 'right', sortable: true, render: (r) => money(r.suggestedPrice) },
          { key: 'expiresAt', header: 'Act by', sortable: true, render: (r) => date(r.expiresAt) },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      {open && <UpsellDrawer o={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); setTick((t) => t + 1); }} />}
    </div>
  );
}

function UpsellDrawer({ o, onClose, onDone }: { o: any; onClose: () => void; onDone: () => void }) {
  const [msg, setMsg] = useState(o.draftMessage ?? '');
  return (
    <Drawer open onClose={onClose} title={o.title} subtitle={`${o.guestName ?? ''} · ${o.propertyName ?? ''}`}
      footer={<>
        {o.status === 'sent' && <ActionButton onClick={async () => { await recordsApi.update('upsells', o.id, { status: 'accepted', revenue: o.suggestedPrice }); toast.success('Marked accepted'); onDone(); }}>Mark accepted</ActionButton>}
        {['suggested', 'sent'].includes(o.status) && <ActionButton variant="ghost" onClick={async () => { await recordsApi.update('upsells', o.id, { status: 'declined' }); onDone(); }}>Decline</ActionButton>}
        {o.status === 'suggested' && <ActionButton variant="default" disabled={!msg.trim()} onClick={async () => { await opsApi.upsellSend(o.id, msg); toast.success('Offer sent to the guest'); onDone(); }}><Send /> Send offer</ActionButton>}
      </>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Type">{titleCase(o.type)}</Field>
        <Field label="Price">{money(o.suggestedPrice)}{o.discountPct ? ` (${o.discountPct}% off)` : ''}</Field>
        <Field label="Status"><StatusPill value={o.status} /></Field>
      </div>
      <Field label="Why this is an opportunity">{o.reason ?? '—'}</Field>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">Message to guest</span>
          <ActionButton onClick={async () => { const r = await opsApi.upsellDraft(o.id); setMsg(r.draft); }}><Sparkles /> Redraft with AI</ActionButton>
        </div>
        <TextArea rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} />
      </div>
    </Drawer>
  );
}
