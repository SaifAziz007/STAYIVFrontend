'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { money, num, titleCase } from '@/components/ops/format';

const CATEGORIES = ['restaurant', 'tours', 'spa', 'transport', 'grocery_delivery', 'pet_care', 'photography', 'bikes_boats', 'florist'];
const STATUSES = ['prospect', 'pitched', 'active', 'declined'];

export default function PartnersPage() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add partner</Button>, []);
  usePageHeader({ title: 'Partner businesses', description: 'Local businesses you recommend to guests for a commission — restaurants, tours, spas, transport', actions });
  return (
    <>
      <RecordsView
        resource="partners"
        reloadKey={tick}
        onRowClick={setEdit}
        searchPlaceholder="Search partners, city, offer…"
        defaultSort={{ field: 'revenueEarned', order: 'desc' }}
        filters={[
          { key: 'status', label: 'Status', options: STATUSES.map((s) => ({ value: s, label: titleCase(s) })) },
          { key: 'category', label: 'Category' },
          { key: 'city', label: 'City', format: (v) => v },
        ]}
        columns={[
          { key: 'name', header: 'Business', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{titleCase(r.category)} · {r.city}</div></div> },
          { key: 'offer', header: 'Guest offer', className: 'max-w-xs', render: (r) => <span className="text-sm line-clamp-2">{r.offer ?? '—'}</span> },
          { key: 'commissionPct', header: 'Commission', align: 'right', render: (r) => (r.commissionPct != null ? `${r.commissionPct}%` : '—') },
          { key: 'guestsReferred', header: 'Guests sent', align: 'right', sortable: true, render: (r) => num(r.guestsReferred) },
          { key: 'revenueEarned', header: 'Earned', align: 'right', sortable: true, render: (r) => money(r.revenueEarned) },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      <RecordFormDrawer
        resource="partners"
        record={edit}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        fields={[
          { key: 'name', label: 'Business name', required: true },
          { key: 'category', label: 'Category', type: 'select', options: CATEGORIES, required: true },
          { key: 'city', label: 'City' },
          { key: 'status', label: 'Status', type: 'select', options: STATUSES },
          { key: 'offer', label: 'Offer for guests', type: 'textarea' },
          { key: 'commissionPct', label: 'Commission %', type: 'number' },
          { key: 'contactName', label: 'Contact name' },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Phone' },
          { key: 'notes', label: 'Notes', type: 'textarea' },
        ]}
      />
    </>
  );
}
