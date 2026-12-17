'use client';

import { useMemo, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { ActionButton, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { ago, money, titleCase } from '@/components/ops/format';

const CATEGORIES = ['paper', 'toiletries', 'kitchen', 'cleaning', 'linens', 'maintenance', 'welcome'];

export default function SuppliesPage() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add supply</Button>, []);
  usePageHeader({ title: 'Supplies', description: 'Saved reorder links per property, with stock levels so nothing runs out between turnovers', actions });
  return (
    <>
      <RecordsView
        resource="supplies"
        reloadKey={tick}
        onRowClick={setEdit}
        searchPlaceholder="Search items or property…"
        defaultSort={{ field: 'propertyName', order: 'asc' }}
        filters={[{ key: 'category', label: 'Category', options: CATEGORIES.map((c) => ({ value: c, label: titleCase(c) })) }, { key: 'propertyName', label: 'Property', format: (v) => v }, { key: 'vendor', label: 'Vendor', format: (v) => v }]}
        rowClassName={(r) => (r.parLevel != null && r.onHand != null && r.onHand < r.parLevel ? 'bg-amber-50/40 dark:bg-amber-950/10' : undefined)}
        columns={[
          { key: 'name', header: 'Item', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{titleCase(r.category)} · {r.vendor}</div></div> },
          { key: 'propertyName', header: 'Property', sortable: true },
          { key: 'onHand', header: 'On hand', align: 'right', render: (r) => r.onHand == null ? '—' : <span className={r.parLevel != null && r.onHand < r.parLevel ? 'font-semibold text-red-600' : ''}>{r.onHand}{r.parLevel != null ? ` / ${r.parLevel}` : ''}</span> },
          { key: 'unitPrice', header: 'Price', align: 'right', render: (r) => money(r.unitPrice, { cents: true }) },
          { key: 'lastOrderedAt', header: 'Last ordered', sortable: true, render: (r) => <span className="text-xs text-gray-500">{r.lastOrderedAt ? ago(r.lastOrderedAt) : 'Never'}</span> },
          { key: 'stock', header: 'Stock', render: (r) => r.parLevel != null && r.onHand != null ? <StatusPill value={r.onHand < r.parLevel ? 'pending' : 'active'} label={r.onHand < r.parLevel ? 'Reorder' : 'OK'} /> : null },
          { key: '_a', header: '', align: 'right', render: (r) => (
            <div className="flex justify-end gap-1">
              {r.url && <a href={r.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-gray-50 dark:hover:bg-muted"><ExternalLink className="h-3.5 w-3.5" /> Order</a>}
              <ActionButton onClick={async () => { await recordsApi.update('supplies', r.id, { lastOrderedAt: new Date().toISOString(), onHand: (r.onHand ?? 0) + (r.quantity ?? 1) }); toast.success('Marked as ordered'); setTick((t) => t + 1); }}>Mark ordered</ActionButton>
            </div>
          ) },
        ]}
      />
      <RecordFormDrawer
        resource="supplies"
        record={edit}
        title={edit?.id ? 'Edit supply' : 'Add supply'}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        defaults={{ vendor: 'Amazon', quantity: 1 }}
        fields={[
          { key: 'name', label: 'Item', required: true },
          { key: 'category', label: 'Category', type: 'select', options: CATEGORIES, required: true },
          { key: 'propertyName', label: 'Property' },
          { key: 'vendor', label: 'Vendor' },
          { key: 'url', label: 'Reorder link', wide: true, placeholder: 'https://www.amazon.com/…' },
          { key: 'quantity', label: 'Order quantity', type: 'number' },
          { key: 'unitPrice', label: 'Unit price', type: 'number' },
          { key: 'onHand', label: 'On hand', type: 'number' },
          { key: 'parLevel', label: 'Reorder below', type: 'number' },
        ]}
      />
    </>
  );
}
