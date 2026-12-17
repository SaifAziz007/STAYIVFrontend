'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Tv } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { recordsApi } from '@/lib/ops-api';
import { CopyButton, Drawer, Field, Select, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { ago, date, titleCase } from '@/components/ops/format';

export default function TvScreensPage() {
  usePageHeader({ title: 'TV welcome screens', description: 'A link for each smart TV that greets the current guest by name with wifi, house rules and local tips' });
  const [open, setOpen] = useState<any | null>(null);
  return (
    <>
      <RecordsView
        resource="tv-screens"
        searchPlaceholder="Search property or screen…"
        onRowClick={setOpen}
        filters={[
          { key: 'status', label: 'Status', options: ['active', 'offline', 'disabled'].map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'theme', label: 'Theme' },
        ]}
        columns={[
          { key: 'propertyName', header: 'Property', render: (r) => <div className="flex items-center gap-2"><Tv className="h-4 w-4 text-gray-400" /><span className="font-medium">{r.propertyName}</span></div> },
          { key: 'name', header: 'Screen' },
          { key: 'pairingCode', header: 'Pairing code', render: (r) => <span className="font-mono">{r.pairingCode ?? '—'}</span> },
          { key: 'theme', header: 'Theme', render: (r) => titleCase(r.theme) },
          { key: 'lastSeenAt', header: 'Last seen', sortable: true, render: (r) => <span className="text-xs text-gray-500">{r.lastSeenAt ? ago(r.lastSeenAt) : 'Never'}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
          { key: '_a', header: '', align: 'right', render: (r) => <CopyButton text={`${window.location.origin}/tv/${r.token}`} label="Copy link" /> },
        ]}
      />
      {open && <TvDrawer screen={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function TvDrawer({ screen, onClose }: { screen: any; onClose: () => void }) {
  const [stays, setStays] = useState<any[]>([]);
  const [res, setRes] = useState('');
  useEffect(() => {
    recordsApi.list('reservations', { propertyName: screen.propertyName, checkOut_from: new Date().toISOString(), sort: 'checkIn', order: 'asc', limit: 10 })
      .then((r) => setStays(r.data)).catch(() => setStays([]));
  }, [screen.propertyName]);
  const url = `/tv/${screen.token}${res ? `?reservation=${res}` : ''}`;
  return (
    <Drawer open onClose={onClose} title={screen.name} subtitle={screen.propertyName} width="max-w-3xl">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-60">
          <div className="text-xs font-medium text-gray-500 mb-1">Preview for guest</div>
          <Select className="w-full" value={res} onChange={setRes} placeholder="Current / next guest (automatic)" options={stays.map((s) => ({ value: s.id, label: `${s.guestName} · ${date(s.checkIn)} → ${date(s.checkOut)}` }))} />
        </div>
        <CopyButton text={`${window.location.origin}${url}`} label="Copy link" />
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /> Open full screen</a>
      </div>
      <div className="aspect-video w-full overflow-hidden rounded-lg border border-gray-200 dark:border-border bg-black">
        <iframe key={url} src={url} title="TV preview" className="h-[200%] w-[200%] origin-top-left scale-50 border-0" />
      </div>
      <Field label="Setup">Open the link in the TV&apos;s browser (or a Fire TV / Chromecast kiosk app) and leave it running. It switches to each new guest automatically.</Field>
    </Drawer>
  );
}
