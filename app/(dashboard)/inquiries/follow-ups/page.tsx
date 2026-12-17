'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Send, Sparkles, TrendingDown } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { authApi } from '@/lib/auth';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, DataTable, Drawer, Field, FilterBar, StatCard, StatusPill, TextArea } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { ago, date, money, num, titleCase } from '@/components/ops/format';

const ACTION_LABEL: Record<string, string> = { reply_now: 'Reply now', follow_up: 'Follow up', wait: 'Wait', closed: 'Closed' };
const ACTION_TONE: Record<string, string> = { reply_now: 'critical', follow_up: 'pending', wait: 'normal', closed: 'closed' };

export default function InquiryFollowUpsPage() {
  usePageHeader({ title: 'Inquiry follow-ups', description: 'Every unbooked inquiry with what to do next, whether the dates are still open, and a price-drop suggestion' });
  const { data, loading, reload } = useLoad<any>(() => opsApi.inquiryPipeline(), []);
  const [filters, setFilters] = useState({ action: '', status: '', property: '' });
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<any | null>(null);
  const rows = useMemo(() => (data?.data ?? []).filter((r: any) =>
    (!filters.action || r.recommendation.nextAction === filters.action) &&
    (!filters.status || r.followUpStatus === filters.status) &&
    (!filters.property || r.propertyName === filters.property) &&
    (!search || `${r.guestName} ${r.propertyName}`.toLowerCase().includes(search.toLowerCase())),
  ).sort((a: any, b: any) => ['reply_now', 'follow_up', 'wait', 'closed'].indexOf(a.recommendation.nextAction) - ['reply_now', 'follow_up', 'wait', 'closed'].indexOf(b.recommendation.nextAction)), [data, filters, search]);
  const c = data?.counts ?? {};
  const props = [...new Set((data?.data ?? []).map((r: any) => r.propertyName).filter(Boolean))].sort() as string[];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Reply now" value={num(c.reply_now)} tone={c.reply_now ? 'red' : undefined} sub="guest wrote last" />
        <StatCard label="Ready to follow up" value={num(c.follow_up)} tone={c.follow_up ? 'amber' : undefined} sub="no answer 24h+" />
        <StatCard label="Waiting" value={num(c.wait)} />
        <StatCard label="Price drop suggested" value={num((data?.data ?? []).filter((r: any) => r.recommendation.discountPct > 0 && r.recommendation.nextAction !== 'closed').length)} icon={<TrendingDown className="h-4 w-4" />} />
      </div>
      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search guest or property…"
        filters={[
          { key: 'action', label: 'Next step', options: Object.entries(ACTION_LABEL).map(([value, label]) => ({ value, label })) },
          { key: 'status', label: 'Follow-up', options: ['new', 'followed_up', 'won', 'lost'].map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'property', label: 'Property', options: props.map((p) => ({ value: p, label: p })) },
        ]}
        values={filters}
        onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))}
        onReset={() => { setFilters({ action: '', status: '', property: '' }); setSearch(''); }}
      />
      <DataTable
        rows={rows}
        loading={loading}
        onRowClick={setOpen}
        columns={[
          { key: 'guestName', header: 'Guest', render: (r) => <div><div className="font-medium">{r.guestName ?? 'Guest'}</div><div className="text-xs text-gray-500">{titleCase(r.platform)} · {ago(r.lastMessageAt)}</div></div> },
          { key: 'propertyName', header: 'Property' },
          { key: 'arrivalDate', header: 'Dates', render: (r) => <div><div>{date(r.arrivalDate)} → {date(r.departureDate)}</div><div className="text-xs text-gray-500">{r.nights} nights · in {r.leadDays} days</div></div> },
          { key: 'available', header: 'Dates open', render: (r) => <StatusPill value={r.available ? 'active' : 'lost'} label={r.available ? 'Available' : 'Booked'} /> },
          { key: 'quote', header: 'Quote', align: 'right', render: (r) => money(r.quote) },
          { key: 'rec', header: 'Suggestion', render: (r) => r.recommendation.discountPct ? <span className="text-sm font-medium text-violet-700 dark:text-violet-300">−{r.recommendation.discountPct}% → {money(r.recommendation.suggestedPrice)}</span> : <span className="text-xs text-gray-400">—</span> },
          { key: 'followUpCount', header: 'Follow-ups', align: 'right' },
          { key: 'next', header: 'Next step', render: (r) => <StatusPill value={ACTION_TONE[r.recommendation.nextAction]} label={ACTION_LABEL[r.recommendation.nextAction]} /> },
        ]}
      />
      {open && <FollowUpDrawer inq={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} />}
    </div>
  );
}

function FollowUpDrawer({ inq, onClose, onDone }: { inq: any; onClose: () => void; onDone: () => void }) {
  const [msg, setMsg] = useState(inq.recommendation.template ?? '');
  const isDemo = authApi.getUser()?.isDemo;
  const r = inq.recommendation;
  return (
    <Drawer open onClose={onClose} title={`${inq.guestName ?? 'Guest'} · ${inq.propertyName ?? ''}`} subtitle={`${date(inq.arrivalDate)} → ${date(inq.departureDate)} · ${titleCase(inq.platform)}`}
      footer={<>
        <Link href={`/chats/conversation/${encodeURIComponent(inq.hospitableInquiryId)}`} className="mr-auto text-sm text-blue-600 hover:underline">Open chat</Link>
        <ActionButton onClick={async () => { await opsApi.inquiryFollowUp(inq.id, { status: 'lost' }); onDone(); }}>Mark lost</ActionButton>
        <ActionButton onClick={async () => { await opsApi.inquiryFollowUp(inq.id, { status: 'won' }); toast.success('Marked as booked'); onDone(); }}>Mark booked</ActionButton>
        {isDemo ? (
          <ActionButton variant="default" disabled={!msg.trim()} onClick={async () => { await opsApi.inquiryFollowUp(inq.id, { message: msg }); toast.success('Follow-up sent (demo)'); onDone(); }}><Send /> Send follow-up</ActionButton>
        ) : (
          <ActionButton variant="default" onClick={async () => { await navigator.clipboard.writeText(msg); await opsApi.inquiryFollowUp(inq.id, { status: 'followed_up' }); toast.success('Copied — paste it in the chat. Marked as followed up.'); window.location.href = `/chats/conversation/${encodeURIComponent(inq.hospitableInquiryId)}`; }}><Send /> Copy & open chat</ActionButton>
        )}
      </>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Next step"><StatusPill value={ACTION_TONE[r.nextAction]} label={ACTION_LABEL[r.nextAction]} /></Field>
        <Field label="Dates">{inq.available ? 'Still available' : 'Booked by someone else'}</Field>
        <Field label="Follow-ups sent">{inq.followUpCount}</Field>
        <Field label="Quote">{money(inq.quote)}</Field>
        <Field label="Suggested price">{r.discountPct ? `${money(r.suggestedPrice)} (−${r.discountPct}%)` : 'Keep the quote'}</Field>
        <Field label="Last message">{ago(inq.lastMessageAt)}</Field>
      </div>
      {r.reasons.length > 0 && <Field label="Why"><ul className="list-disc pl-5 space-y-0.5">{r.reasons.map((x: string) => <li key={x}>{x}</li>)}</ul></Field>}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">Follow-up message</span>
          <ActionButton onClick={async () => { const d: any = await opsApi.inquiryDraft(inq.id); setMsg(d.draft); }}><Sparkles /> Draft with AI</ActionButton>
        </div>
        <TextArea rows={6} value={msg} onChange={(e) => setMsg(e.target.value)} />
      </div>
    </Drawer>
  );
}
