'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { date, money, titleCase } from '@/components/ops/format';

const TYPES = ['income', 'expense', 'fee', 'refund', 'payout', 'tax'];
const CATEGORIES = ['accommodation', 'cleaning_fee', 'pet_fee', 'addon', 'channel_commission', 'payment_processing', 'management_fee', 'owner_payout', 'cleaning_cost', 'maintenance', 'utilities', 'supplies', 'software', 'occupancy_tax', 'refund'];

export default function LedgerPage() {
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add entry</Button>, []);
  usePageHeader({ title: 'Ledger', description: 'Every transaction across channels — positive is money in, negative is money out', actions });
  return (
    <>
      <RecordsView
        resource="ledger"
        reloadKey={tick}
        onRowClick={setEdit}
        pageSize={50}
        searchPlaceholder="Search description or property…"
        defaultSort={{ field: 'date', order: 'desc' }}
        filters={[
          { key: 'type', label: 'Type', options: TYPES.map((t) => ({ value: t, label: titleCase(t) })) },
          { key: 'category', label: 'Category' },
          { key: 'channel', label: 'Channel' },
          { key: 'propertyName', label: 'Property', format: (v) => v },
          { key: 'status', label: 'Status', options: ['cleared', 'pending', 'reconciled'].map((t) => ({ value: t, label: titleCase(t) })) },
        ]}
        columns={[
          { key: 'date', header: 'Date', sortable: true, render: (r) => date(r.date) },
          { key: 'description', header: 'Description', render: (r) => <div><div>{r.description ?? titleCase(r.category)}</div><div className="text-xs text-gray-500">{titleCase(r.type)} · {titleCase(r.category)}</div></div> },
          { key: 'channel', header: 'Channel', render: (r) => (r.channel ? titleCase(r.channel) : '—') },
          { key: 'propertyName', header: 'Property', sortable: true },
          { key: 'amount', header: 'Amount', align: 'right', sortable: true, render: (r) => <span className={r.amount < 0 ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}>{money(r.amount, { cents: true })}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      <RecordFormDrawer
        resource="ledger"
        record={edit}
        title={edit?.id ? 'Edit entry' : 'Add entry'}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        defaults={{ date: new Date().toISOString(), status: 'cleared' }}
        fields={[
          { key: 'date', label: 'Date', type: 'date', required: true },
          { key: 'amount', label: 'Amount (negative = money out)', type: 'number', required: true },
          { key: 'type', label: 'Type', type: 'select', options: TYPES, required: true },
          { key: 'category', label: 'Category', type: 'select', options: CATEGORIES, required: true },
          { key: 'channel', label: 'Channel', type: 'select', options: ['airbnb', 'vrbo', 'booking', 'direct', 'stripe'] },
          { key: 'status', label: 'Status', type: 'select', options: ['cleared', 'pending', 'reconciled'] },
          { key: 'propertyName', label: 'Property', wide: true },
          { key: 'description', label: 'Description', type: 'textarea' },
        ]}
      />
    </>
  );
}
