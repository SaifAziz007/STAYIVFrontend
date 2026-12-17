'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { ActionButton, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { money, titleCase } from '@/components/ops/format';

const KINDS = ['early_checkin', 'late_checkout', 'extra_night', 'pet_fee', 'mid_stay_clean', 'experience', 'souvenir', 'partner'];

export default function UpsellProductsPage() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> New product</Button>, []);
  usePageHeader({ title: 'Add-on products', description: 'What guests can buy in their portal — early check-in, late checkout, pet fee, souvenirs, experiences', actions });
  return (
    <>
      <RecordsView
        resource="upsell-products"
        reloadKey={tick}
        onRowClick={setEdit}
        searchPlaceholder="Search products…"
        filters={[{ key: 'kind', label: 'Type', options: KINDS.map((k) => ({ value: k, label: titleCase(k) })) }, { key: 'active', label: 'Active', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Hidden' }] }]}
        columns={[
          { key: 'name', header: 'Product', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500 line-clamp-1">{r.description}</div></div> },
          { key: 'kind', header: 'Type', render: (r) => titleCase(r.kind) },
          { key: 'price', header: 'Price', align: 'right', sortable: true, render: (r) => money(r.price) },
          { key: 'partnerName', header: 'Partner', render: (r) => r.partnerName ? `${r.partnerName}${r.commissionPct ? ` (${r.commissionPct}%)` : ''}` : '—' },
          { key: 'active', header: 'Status', render: (r) => <StatusPill value={r.active ? 'active' : 'disabled'} label={r.active ? 'Active' : 'Hidden'} /> },
          { key: '_a', header: '', align: 'right', render: (r) => <ActionButton onClick={async () => { await recordsApi.update('upsell-products', r.id, { active: !r.active }); setTick((t) => t + 1); }}>{r.active ? 'Hide' : 'Show'}</ActionButton> },
        ]}
      />
      <RecordFormDrawer
        resource="upsell-products"
        record={edit}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'kind', label: 'Type', type: 'select', options: KINDS, required: true },
          { key: 'price', label: 'Price (USD)', type: 'number', required: true },
          { key: 'description', label: 'Description', type: 'textarea' },
          { key: 'partnerName', label: 'Partner business' },
          { key: 'commissionPct', label: 'Commission %', type: 'number' },
          { key: 'active', label: 'Show in guest portal', type: 'boolean' },
        ]}
      />
    </>
  );
}
