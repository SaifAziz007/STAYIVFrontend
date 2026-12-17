'use client';

import { useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, CopyButton, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { ago, num } from '@/components/ops/format';

const portalUrl = (token: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/portal/${token}`;

export default function GuestPortalsPage() {
  const [tick, setTick] = useState(0);
  const actions = useMemo(() => (
    <ActionButton onClick={async () => { const r = await opsApi.syncPortals(); toast.success(r.created ? `Created ${r.created} portal(s)` : 'Every confirmed booking already has a portal'); setTick((t) => t + 1); }}>
      <RefreshCw /> Create missing portals
    </ActionButton>
  ), []);
  usePageHeader({ title: 'Guest portals', description: 'Created automatically for every confirmed booking: check-in instructions, guidebook, local tips, paid add-ons and forms', actions });

  return (
    <RecordsView
      resource="portals"
      reloadKey={tick}
      searchPlaceholder="Search guest or property…"
      defaultSort={{ field: 'createdAt', order: 'desc' }}
      filters={[
        { key: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }] },
        { key: 'checkInFormDone', label: 'Check-in forms', options: [{ value: 'true', label: 'Complete' }, { value: 'false', label: 'Incomplete' }] },
        { key: 'propertyName', label: 'Property', format: (v) => v },
      ]}
      columns={[
        { key: 'guestName', header: 'Guest', render: (r) => <div className="font-medium">{r.guestName ?? '—'}</div> },
        { key: 'propertyName', header: 'Property' },
        { key: 'views', header: 'Views', align: 'right', sortable: true, render: (r) => num(r.views) },
        { key: 'lastViewedAt', header: 'Last opened', sortable: true, render: (r) => <span className="text-xs text-gray-500">{r.lastViewedAt ? ago(r.lastViewedAt) : 'Not opened'}</span> },
        { key: 'checkInFormDone', header: 'Forms', render: (r) => <StatusPill value={r.checkInFormDone ? 'signed' : 'pending'} label={r.checkInFormDone ? 'Complete' : 'Pending'} /> },
        { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        {
          key: '_a', header: '', align: 'right', render: (r) => (
            <div className="flex justify-end gap-1">
              <CopyButton text={portalUrl(r.token)} label="Copy link" />
              <a href={`/portal/${r.token}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /> Preview</a>
            </div>
          ),
        },
      ]}
    />
  );
}
