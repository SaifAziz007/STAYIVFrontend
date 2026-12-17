'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ScanSearch } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { ago, titleCase } from '@/components/ops/format';

const ACTION_LINK: Record<string, string> = {
  issue: '/issues', lost_found: '/lost-found', pending_payment: '/pending-payments', upsell: '/upsells', claim: '/claimed-chats', review_watch: '/reviews/tracker',
};

export default function InsightsPage() {
  const [tick, setTick] = useState(0);
  const actions = useMemo(
    () => (
      <ActionButton
        variant="default"
        onClick={async () => {
          const r = await opsApi.scanInsights({ sinceHours: 72 });
          toast.success(r.created ? `Found ${r.created} new item(s) in ${r.scannedMessages} messages` : `Scanned ${r.scannedMessages} messages — nothing new`);
          setTick((t) => t + 1);
        }}
      >
        <ScanSearch /> Scan recent chats
      </ActionButton>
    ),
    [],
  );
  usePageHeader({
    title: 'AI insights',
    description: 'What the AI picked up in guest chats — refund requests, complaints, troubleshooting, lost items, deposits, upsells — and what it did about it',
    actions,
  });

  return (
    <RecordsView
      resource="insights"
      reloadKey={tick}
      searchPlaceholder="Search guest, property, message…"
      defaultSort={{ field: 'detectedAt', order: 'desc' }}
      filters={[
        { key: 'status', label: 'Status', options: ['open', 'actioned', 'dismissed'].map((v) => ({ value: v, label: titleCase(v) })) },
        { key: 'type', label: 'Type' },
        { key: 'severity', label: 'Severity', options: ['critical', 'high', 'medium', 'low'].map((v) => ({ value: v, label: titleCase(v) })) },
        { key: 'propertyName', label: 'Property', format: (v) => v },
      ]}
      rowClassName={(r) => (r.status === 'open' && ['critical', 'high'].includes(r.severity) ? 'bg-amber-50/40 dark:bg-amber-950/10' : undefined)}
      columns={[
        { key: 'detectedAt', header: 'When', sortable: true, render: (r) => <span className="text-xs text-gray-500 whitespace-nowrap">{ago(r.detectedAt)}</span> },
        { key: 'type', header: 'Signal', render: (r) => <div className="flex flex-col gap-1"><span className="font-medium">{titleCase(r.type)}</span><StatusPill value={r.severity} /></div> },
        { key: 'guestName', header: 'Guest', render: (r) => <div><div className="font-medium">{r.guestName ?? '—'}</div><div className="text-xs text-gray-500">{r.propertyName}</div></div> },
        { key: 'summary', header: 'What happened', className: 'max-w-md', render: (r) => <div><div>{r.summary}</div>{r.evidence && <div className="mt-0.5 line-clamp-2 text-xs italic text-gray-500">“{r.evidence}”</div>}</div> },
        { key: 'actionType', header: 'Action taken', render: (r) => (r.actionType ? <Link className="text-blue-600 hover:underline text-xs" href={ACTION_LINK[r.actionType] ?? '#'} onClick={(e) => e.stopPropagation()}>{titleCase(r.actionType)}</Link> : <span className="text-xs text-gray-400">—</span>) },
        { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill value={r.status} /> },
        {
          key: '_a', header: '', align: 'right', render: (r) => (
            <div className="flex justify-end gap-1">
              <Link href={`/chats/conversation/${encodeURIComponent(r.conversationId)}`} className="rounded-md border px-2 py-1 text-xs hover:bg-gray-50 dark:hover:bg-muted">Open chat</Link>
              {r.status === 'open' && (
                <>
                  <ActionButton onClick={async () => { await opsApi.resolveInsight(r.id, 'actioned'); setTick((t) => t + 1); }}>Done</ActionButton>
                  <ActionButton variant="ghost" onClick={async () => { await opsApi.resolveInsight(r.id, 'dismissed'); setTick((t) => t + 1); }}>Dismiss</ActionButton>
                </>
              )}
            </div>
          ),
        },
      ]}
    />
  );
}
