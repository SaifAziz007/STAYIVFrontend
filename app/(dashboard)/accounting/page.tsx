'use client';

import { useState } from 'react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { DataTable, FilterBar, Panel, RangePicker, StatCard, Tabs, rangeFor, type DateRange } from '@/components/ops/ui';
import { BarList, TrendChart } from '@/components/ops/charts';
import { useLoad } from '@/components/ops/use-records';
import { compactMoney, money, titleCase } from '@/components/ops/format';

const groupCols = (label: string) => [
  { key: 'key', header: label, render: (r: any) => <span className="font-medium">{label === 'Channel' ? titleCase(r.key) : r.key}</span> },
  { key: 'gross', header: 'Gross', align: 'right' as const, render: (r: any) => money(r.gross) },
  { key: 'fees', header: 'OTA & card fees', align: 'right' as const, render: (r: any) => money(r.fees) },
  { key: 'expenses', header: 'Expenses', align: 'right' as const, render: (r: any) => money(r.expenses) },
  { key: 'refunds', header: 'Refunds', align: 'right' as const, render: (r: any) => money(r.refunds) },
  { key: 'net', header: 'Net', align: 'right' as const, render: (r: any) => <span className="font-semibold">{money(r.net)}</span> },
  { key: 'managementFees', header: 'Mgmt fees', align: 'right' as const, render: (r: any) => money(r.managementFees) },
];

export default function AccountingPage() {
  usePageHeader({ title: 'Accounting', description: 'Income from every OTA and direct booking, fees, expenses, management fees and owner payouts' });
  const [range, setRange] = useState<DateRange>(() => rangeFor('mtd'));
  const [filters, setFilters] = useState({ ownerId: '', channel: '' });
  const [view, setView] = useState<'channel' | 'property' | 'owner' | 'month'>('channel');
  const { data: owners } = useLoad(() => recordsApi.list('owners', { limit: 100, sort: 'name', order: 'asc' }), []);
  const { data: s, loading } = useLoad<any>(() => opsApi.accounting({ from: range.from, to: range.to, ...filters }), [range.from, range.to, filters.ownerId, filters.channel]);
  const t = s?.totals;
  const margin = t?.gross ? (t.net / t.gross) * 100 : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <RangePicker value={range} onChange={setRange} options={['7d', '30d', 'mtd', 'last_month', '90d', 'ytd', 'custom']} />
        <FilterBar
          filters={[
            { key: 'ownerId', label: 'Owner', options: (owners?.data ?? []).map((o: any) => ({ value: o.id, label: o.name })) },
            { key: 'channel', label: 'Channel', options: ['airbnb', 'vrbo', 'booking', 'direct', 'stripe'].map((c) => ({ value: c, label: titleCase(c) })) },
          ]}
          values={filters}
          onChange={(k, v) => setFilters((p) => ({ ...p, [k]: v }))}
          onReset={() => setFilters({ ownerId: '', channel: '' })}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Gross income" value={loading && !s ? '…' : money(t?.gross)} />
        <StatCard label="OTA & card fees" value={money(t?.fees)} />
        <StatCard label="Expenses" value={money(t?.expenses)} sub={`refunds ${money(t?.refunds)}`} />
        <StatCard label="Net operating" value={money(t?.net)} sub={margin != null ? `${margin.toFixed(1)}% margin` : undefined} />
        <StatCard label="Management fees" value={money(t?.managementFees)} sub="your revenue" />
        <StatCard label="Owner payouts" value={money(Math.abs(t?.ownerPayouts ?? 0))} href="/accounting/statements" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Net by month" className="xl:col-span-2">
          <TrendChart ariaLabel="Net by month" data={(s?.byMonth ?? []).map((m: any) => ({ label: m.key, value: m.net }))} format={compactMoney} formatLabel={(l) => new Date(`${l}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })} />
        </Panel>
        <Panel title="Largest categories" description="Money in and out">
          <BarList data={(s?.byCategory ?? []).map((c: any) => ({ label: `${titleCase(c.category)}${c.amount < 0 ? ' (out)' : ''}`, value: Math.abs(c.amount) }))} format={compactMoney} limit={8} />
        </Panel>
      </div>

      <Tabs value={view} onChange={setView} tabs={[{ value: 'channel', label: 'By channel' }, { value: 'property', label: 'By property' }, { value: 'owner', label: 'By owner' }, { value: 'month', label: 'By month' }]} />
      <DataTable
        rowKey={(r) => r.key}
        loading={loading}
        rows={view === 'channel' ? s?.byChannel ?? [] : view === 'property' ? s?.byProperty ?? [] : view === 'owner' ? s?.byOwner ?? [] : s?.byMonth ?? []}
        columns={groupCols(view === 'channel' ? 'Channel' : view === 'property' ? 'Property' : view === 'owner' ? 'Owner' : 'Month')}
      />
    </div>
  );
}
