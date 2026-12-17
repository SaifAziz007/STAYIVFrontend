'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, DataTable, Drawer, ExportButton, FilterBar, Pagination, StatusPill, TextArea, useDebounced } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { date, money, titleCase } from '@/components/ops/format';

const SEGMENTS = ['returning', 'corporate', 'family', 'pets', 'long_stay', 'group', 'direct'];
const HINT: Record<string, string> = {
  returning: 'Thank-you offer for a direct rebooking', corporate: 'Corporate rates for teams travelling often', pets: 'Pet-friendly listings and pet kits',
  family: 'School holiday availability', long_stay: 'Monthly rates', group: 'Larger homes and event packages', direct: 'Loyalty discount',
};

export default function GuestsPage() {
  usePageHeader({ title: 'Guests & segments', description: 'Everyone who stayed, de-duplicated across channels — filter a segment, export it, or message it in bulk' });
  const [filters, setFilters] = useState({ segment: '', platform: '', minSpend: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [composer, setComposer] = useState(false);
  const q = useDebounced(search);
  const query = { ...filters, search: q, page, limit: 50 };
  const { data, loading } = useLoad<any>(() => opsApi.guests(query), [JSON.stringify(query)]);
  const rows = data?.data ?? [];
  const chosen = rows.filter((r: any) => selected.has(r.key));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SEGMENTS.map((s) => (
          <button key={s} type="button" onClick={() => { setFilters((p) => ({ ...p, segment: p.segment === s ? '' : s })); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${filters.segment === s ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : 'border-gray-200 dark:border-border hover:border-blue-300'}`}
            title={HINT[s]}>
            {titleCase(s)} <span className="text-gray-500">{data?.segments?.[s] ?? 0}</span>
          </button>
        ))}
      </div>
      <FilterBar
        search={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search name, email, phone, company…"
        filters={[
          { key: 'platform', label: 'Channel', options: ['airbnb', 'vrbo', 'booking', 'direct'].map((c) => ({ value: c, label: titleCase(c) })) },
          { key: 'minSpend', label: 'Spend', options: [{ value: '1000', label: '$1k+' }, { value: '2500', label: '$2.5k+' }, { value: '5000', label: '$5k+' }] },
        ]}
        values={filters}
        onChange={(k, v) => { setFilters((p) => ({ ...p, [k]: v })); setPage(1); }}
        onReset={() => { setFilters({ segment: '', platform: '', minSpend: '' }); setSearch(''); }}
      >
        <ActionButton disabled={!chosen.length} onClick={() => setComposer(true)}><Send /> Message {chosen.length || ''} selected</ActionButton>
        <ExportButton onExport={() => opsApi.guestsExport({ ...filters, search: q })} label="Export segment" />
      </FilterBar>
      {filters.segment && <p className="text-xs text-gray-500">Idea for this segment: {HINT[filters.segment]}.</p>}
      <DataTable
        rows={rows}
        loading={loading}
        rowKey={(r) => r.key}
        selectable
        selected={selected}
        onSelect={setSelected}
        columns={[
          { key: 'name', header: 'Guest', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{r.email ?? r.phone ?? '—'}</div></div> },
          { key: 'company', header: 'Company', render: (r) => r.company ?? '—' },
          { key: 'stays', header: 'Stays', align: 'right' },
          { key: 'nights', header: 'Nights', align: 'right' },
          { key: 'spend', header: 'Spend', align: 'right', render: (r) => money(r.spend) },
          { key: 'lastStay', header: 'Last stay', render: (r) => date(r.lastStay) },
          { key: 'tags', header: 'Segments', render: (r) => <div className="flex flex-wrap gap-1">{r.tags.map((t: string) => <StatusPill key={t} value={t === 'returning' ? 'active' : 'normal'} label={titleCase(t)} />)}</div> },
          { key: '_a', header: '', align: 'right', render: (r) => (r.conversationId ? <Link href={`/chats/conversation/${encodeURIComponent(r.conversationId)}`} onClick={(e) => e.stopPropagation()} className="text-xs text-blue-600 hover:underline">Chat</Link> : null) },
        ]}
      />
      <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} total={data?.total ?? 0} onPage={setPage} label="guests" />
      {composer && <BulkComposer guests={chosen} onClose={() => setComposer(false)} onSent={() => { setComposer(false); setSelected(new Set()); }} />}
    </div>
  );
}

function BulkComposer({ guests, onClose, onSent }: { guests: any[]; onClose: () => void; onSent: () => void }) {
  const [msg, setMsg] = useState('Hi {{first_name}}! Thanks again for staying with us. As a returning guest you get 10% off your next stay when you book direct — just reply and we will send dates and a link.');
  const ids = useMemo(() => guests.map((g) => g.conversationId).filter(Boolean), [guests]);
  return (
    <Drawer open onClose={onClose} title={`Message ${guests.length} guest${guests.length > 1 ? 's' : ''}`} subtitle="Sent to each guest's latest conversation. {{first_name}} is replaced per guest."
      footer={<ActionButton variant="default" disabled={!msg.trim() || !ids.length} onClick={async () => {
        if (!confirm(`Send this message to ${ids.length} guest(s)?`)) return;
        const r: any = await opsApi.bulkMessage(ids, msg);
        if (r.queued) toast.success(`Sent to ${r.queued} guest(s)${r.simulated ? ' (demo — not delivered)' : ''}`); else toast.info(r.message);
        onSent();
      }}><Send /> Send</ActionButton>}>
      <TextArea rows={6} value={msg} onChange={(e) => setMsg(e.target.value)} />
      <div className="text-xs text-gray-500">{guests.map((g) => g.name).join(', ')}</div>
    </Drawer>
  );
}
