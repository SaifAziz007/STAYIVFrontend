'use client';

import { usePageHeader } from '@/components/layout/page-header-context';
import { StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { date, money, titleCase } from '@/components/ops/format';

export default function PortalOrdersPage() {
  usePageHeader({ title: 'Add-on orders', description: 'Early check-ins, late checkouts, pet fees and extras guests paid for through Stripe in their portal' });
  return (
    <RecordsView
      resource="portal-orders"
      searchPlaceholder="Search guest, property, item…"
      defaultSort={{ field: 'createdAt', order: 'desc' }}
      filters={[
        { key: 'kind', label: 'Type' },
        { key: 'status', label: 'Status', options: ['paid', 'pending', 'refunded', 'failed'].map((v) => ({ value: v, label: titleCase(v) })) },
        { key: 'propertyName', label: 'Property', format: (v) => v },
      ]}
      columns={[
        { key: 'createdAt', header: 'Date', sortable: true, render: (r) => date(r.paidAt ?? r.createdAt) },
        { key: 'guestName', header: 'Guest', render: (r) => <span className="font-medium">{r.guestName}</span> },
        { key: 'propertyName', header: 'Property' },
        { key: 'item', header: 'Item', render: (r) => <div><div>{r.item}</div><div className="text-xs text-gray-500">{titleCase(r.kind)}</div></div> },
        { key: 'amount', header: 'Amount', align: 'right', sortable: true, render: (r) => money(r.amount, { cents: true }) },
        { key: 'stripePaymentId', header: 'Stripe', render: (r) => <span className="font-mono text-xs text-gray-500">{r.stripePaymentId ?? '—'}</span> },
        { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
      ]}
    />
  );
}
