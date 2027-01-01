'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Sparkles, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { AddButton } from '@/components/ops/add-entry';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, CopyButton, DataTable, Drawer, Field, FilterBar, Panel, StatCard, StatusPill, Tabs, TextArea } from '@/components/ops/ui';
import { BarList } from '@/components/ops/charts';
import { useLoad } from '@/components/ops/use-records';
import { date, num, titleCase } from '@/components/ops/format';

type Review = Record<string, any>;

const stars = (n: number) => `${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}`;

export default function ReviewTrackerPage() {
  const { data, loading, reload } = useLoad<any>(() => opsApi.reviewTracker(), []);
  const actions = useMemo(() => <AddButton kind="review" onAdded={reload} />, [reload]);
  usePageHeader({ title: 'Review tracker', description: 'Live negative reviews, guests at risk of leaving one, and how to resolve each', actions });
  const [tab, setTab] = useState<'reviews' | 'risk' | 'property'>('reviews');
  const [open, setOpen] = useState<Review | null>(null);
  const [filters, setFilters] = useState({ rating: '', status: '', platform: '', property: '' });
  const [search, setSearch] = useState('');

  const reviews: Review[] = useMemo(() => {
    const list: Review[] = data?.negative ?? [];
    return list.filter((r) =>
      (!filters.rating || (filters.rating === 'neg' ? r.rating <= 3 : Math.round(r.rating) === 4)) &&
      (!filters.status || (filters.status === 'unresponded' ? !r.responseText : r.status === filters.status)) &&
      (!filters.platform || r.platform === filters.platform) &&
      (!filters.property || r.propertyName === filters.property) &&
      (!search || `${r.guestName} ${r.publicReview} ${r.privateFeedback} ${r.propertyName}`.toLowerCase().includes(search.toLowerCase())),
    );
  }, [data, filters, search]);

  const s = data?.summary;
  const uniq = (k: string) => [...new Set((data?.negative ?? []).map((r: Review) => r[k]).filter(Boolean))].sort().map((v) => ({ value: String(v), label: k === 'platform' ? titleCase(String(v)) : String(v) }));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="3★ or less" value={num(s?.negativeReviews)} tone={s?.negativeReviews ? 'red' : undefined} />
        <StatCard label="4★ reviews" value={num(s?.fourStar)} />
        <StatCard label="Need a response" value={num(s?.needsResponse)} tone={s?.needsResponse ? 'amber' : undefined} />
        <StatCard label="Guests at risk" value={num(s?.atRisk)} sub="no review yet" tone={s?.atRisk ? 'amber' : undefined} />
        <StatCard label="Removal requested" value={num(s?.removalRequested)} href="/review-removal" />
        <StatCard label="Removed" value={num(s?.removed)} />
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'reviews', label: 'Under 5 stars', count: data?.negative?.length },
        { value: 'risk', label: 'At-risk guests', count: data?.atRisk?.length },
        { value: 'property', label: 'By property' },
      ]} />

      {tab === 'reviews' && (
        <>
          <FilterBar
            search={search}
            onSearch={setSearch}
            searchPlaceholder="Search review text, guest, property…"
            filters={[
              { key: 'rating', label: 'Rating', options: [{ value: 'neg', label: '3★ or less' }, { value: '4', label: '4★' }] },
              { key: 'status', label: 'Status', options: [{ value: 'unresponded', label: 'No response yet' }, { value: 'new', label: 'New' }, { value: 'responded', label: 'Responded' }, { value: 'removal_requested', label: 'Removal requested' }, { value: 'removed', label: 'Removed' }] },
              { key: 'platform', label: 'Channel', options: uniq('platform') },
              { key: 'property', label: 'Property', options: uniq('propertyName') },
            ]}
            values={filters}
            onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))}
            onReset={() => { setFilters({ rating: '', status: '', platform: '', property: '' }); setSearch(''); }}
          />
          <DataTable
            rows={reviews}
            loading={loading}
            onRowClick={setOpen}
            columns={[
              { key: 'rating', header: 'Rating', render: (r) => <span className={r.rating <= 3 ? 'text-red-600 font-semibold' : 'text-amber-600 font-semibold'} title={`${r.rating} stars`}>{stars(r.rating)}</span> },
              { key: 'guestName', header: 'Guest', render: (r) => <div><div className="font-medium">{r.guestName}</div><div className="text-xs text-gray-500">{titleCase(r.platform)} · {date(r.reviewedAt)}</div></div> },
              { key: 'propertyName', header: 'Property' },
              { key: 'publicReview', header: 'Review', className: 'max-w-md', render: (r) => <span className="line-clamp-2 text-sm">{r.publicReview || <em className="text-gray-400">No public text</em>}</span> },
              { key: 'topics', header: 'Topics', render: (r) => <div className="flex flex-wrap gap-1">{(r.topics ?? []).slice(0, 3).map((t: string) => <StatusPill key={t} value="normal" label={titleCase(t)} />)}</div> },
              { key: 'status', header: 'Status', render: (r) => (r.responseText ? <StatusPill value={r.status === 'new' ? 'responded' : r.status} /> : <StatusPill value="pending" label="Needs response" />) },
            ]}
          />
        </>
      )}

      {tab === 'risk' && (
        <div className="grid gap-3 lg:grid-cols-2">
          {(data?.atRisk ?? []).map((g: any) => (
            <Panel key={g.id} title={<span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-amber-500" />{g.guestName} · {g.propertyName}</span>} description={`${titleCase(g.stage)} · ${date(g.checkIn)} → ${date(g.checkOut)} · ${titleCase(g.platform)}`}
              actions={<StatusPill value={g.riskScore >= 75 ? 'critical' : 'high'} label={`Risk ${g.riskScore}`} />}>
              <div className="space-y-3 text-sm">
                <div><div className="text-xs font-medium text-gray-500 mb-1">Signals</div><ul className="list-disc pl-5 space-y-0.5">{g.signals.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul></div>
                <div><div className="text-xs font-medium text-gray-500 mb-1">How to resolve</div><ol className="list-decimal pl-5 space-y-0.5 text-gray-700 dark:text-foreground">{g.playbook.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol></div>
                <Link href={`/chats/conversation/${encodeURIComponent(g.conversationId ?? g.id)}`} className="inline-block rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted">Open conversation</Link>
              </div>
            </Panel>
          ))}
          {!loading && !data?.atRisk?.length && <p className="text-sm text-gray-500">No guests at risk right now.</p>}
        </div>
      )}

      {tab === 'property' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Lowest-rated properties" description="Average rating across all reviews">
            <BarList data={(data?.byProperty ?? []).filter((p: any) => p.avgRating).slice(0, 12).map((p: any) => ({ label: p.propertyName, value: p.avgRating }))} format={(v) => `${v.toFixed(2)}★`} max={5} limit={12} />
          </Panel>
          <DataTable rowKey={(r) => r.propertyName} rows={data?.byProperty ?? []} columns={[
            { key: 'propertyName', header: 'Property' },
            { key: 'avgRating', header: 'Avg', align: 'right', render: (r) => (r.avgRating ? `${r.avgRating.toFixed(2)}★` : '—') },
            { key: 'reviews', header: 'Reviews', align: 'right' },
          ]} />
        </div>
      )}

      <ReviewDrawer review={open} onClose={() => setOpen(null)} onChanged={() => { reload(); }} />
    </div>
  );
}

function ReviewDrawer({ review, onClose, onChanged }: { review: Review | null; onClose: () => void; onChanged: () => void }) {
  const [draft, setDraft] = useState('');
  const [removal, setRemoval] = useState<{ draft: string; policyBasis: string; id?: string } | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  if (review && review.id !== lastId) {
    setLastId(review.id);
    setDraft(review.responseText ?? review.responseDraft ?? '');
    setRemoval(null);
  }
  if (!review) return null;
  return (
    <Drawer open onClose={onClose} title={`${review.guestName} · ${review.rating}★`} subtitle={`${review.propertyName} · ${titleCase(review.platform)} · ${date(review.reviewedAt)}`}>
      <Field label="Public review">{review.publicReview || <em className="text-gray-400">No public text</em>}</Field>
      {review.privateFeedback && <Field label="Private feedback">{review.privateFeedback}</Field>}
      {review.categoryRatings && (
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(review.categoryRatings).map(([k, v]) => (
            <div key={k} className="rounded-md bg-gray-50 dark:bg-muted/30 px-2 py-1.5 text-xs"><div className="text-gray-500">{titleCase(k)}</div><div className={Number(v) < 4 ? 'font-semibold text-red-600' : 'font-semibold'}>{String(v)}★</div></div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-gray-500">Public response {review.responseText && <StatusPill value="responded" />}</div>
          <ActionButton onClick={async () => { const r = await opsApi.draftReviewResponse(review.id); setDraft(r.draft); toast.success(r.ai ? 'AI drafted a response' : 'Drafted from template'); }}>
            <Sparkles /> Draft with AI
          </ActionButton>
        </div>
        <TextArea rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write or draft a response…" />
        <div className="flex justify-end gap-2">
          {draft && <CopyButton text={draft} />}
          <ActionButton variant="default" disabled={!draft.trim()} onClick={async () => { await opsApi.respondReview(review.id, draft); toast.success('Response saved'); onChanged(); }}>Post response</ActionButton>
        </div>
      </div>

      {review.rating < 5 && (
        <div className="space-y-2 rounded-lg border border-violet-200 dark:border-violet-900 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium">Ask {titleCase(review.platform)} to remove it</div>
              <div className="text-xs text-gray-500">AI checks the review against {titleCase(review.platform)}’s review policy and the message thread.</div>
            </div>
            <ActionButton onClick={async () => { const r = await opsApi.requestRemoval(review.id); setRemoval({ draft: r.draft, policyBasis: r.policyBasis, id: r.removal?.id }); onChanged(); toast.success('Removal request drafted'); }}>
              <Sparkles /> Draft request
            </ActionButton>
          </div>
          {removal && (
            <>
              <Field label="Policy basis">{removal.policyBasis}</Field>
              <TextArea rows={10} value={removal.draft} onChange={(e) => setRemoval({ ...removal, draft: e.target.value })} />
              <div className="flex justify-end gap-2">
                <CopyButton text={removal.draft} />
                {removal.id && (
                  <ActionButton variant="default" onClick={async () => { await opsApi.submitRemoval(removal.id!, removal.draft); toast.success('Marked as submitted to the OTA'); onChanged(); }}>
                    Mark submitted
                  </ActionButton>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
