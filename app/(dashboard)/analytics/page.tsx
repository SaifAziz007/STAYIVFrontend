'use client';

import { useState } from 'react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { DataTable, Panel, RangePicker, StatCard, rangeFor, type DateRange } from '@/components/ops/ui';
import { BarList, Columns, Meter, TrendChart } from '@/components/ops/charts';
import { useLoad } from '@/components/ops/use-records';
import { compactMoney, minutes, money, num, pct, titleCase } from '@/components/ops/format';

export default function AnalyticsPage() {
  usePageHeader({ title: 'Analytics', description: 'Revenue, occupancy, channels, guests and reviews' });
  const [range, setRange] = useState<DateRange>(() => rangeFor('30d'));
  const { data: a, loading } = useLoad<any>(() => opsApi.analytics({ from: range.from, to: range.to }), [range.from, range.to]);
  const s = a?.summary;

  return (
    <div className="space-y-6">
      <RangePicker value={range} onChange={setRange} options={['7d', '30d', '90d', 'mtd', 'last_month', 'ytd', 'custom']} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <StatCard label="Revenue" value={loading && !a ? '…' : money(s?.revenue)} />
        <StatCard label="Nights sold" value={num(s?.nightsSold)} />
        <StatCard label="Occupancy" value={pct(s?.occupancyPct)} />
        <StatCard label="ADR" value={money(s?.adr)} />
        <StatCard label="RevPAR" value={money(s?.revpar)} />
        <StatCard label="Avg lead time" value={s?.avgLeadTimeDays != null ? `${num(s.avgLeadTimeDays, 1)} d` : '—'} />
        <StatCard label="Avg length of stay" value={s?.avgLengthOfStay != null ? `${num(s.avgLengthOfStay, 1)} n` : '—'} />
        <StatCard label="Avg rating" value={s?.avgRating != null ? `${num(s.avgRating, 2)}★` : '—'} sub={`${num(s?.reviews)} reviews`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Monthly revenue" description="Last 12 months, earned by stay night">
          <TrendChart ariaLabel="Monthly revenue" data={(a?.monthly ?? []).map((m: any) => ({ label: m.month, value: m.revenue }))} format={compactMoney} formatLabel={(l) => new Date(`${l}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })} />
        </Panel>
        <Panel title="Monthly occupancy" description="Nights sold ÷ nights available">
          <TrendChart ariaLabel="Monthly occupancy" data={(a?.monthly ?? []).map((m: any) => ({ label: m.month, value: m.occupancy }))} format={(v) => `${Math.round(v)}%`} formatLabel={(l) => new Date(`${l}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Revenue by channel">
          <BarList data={(a?.byChannel ?? []).map((c: any) => ({ label: titleCase(c.channel), value: c.revenue }))} format={compactMoney} extra={(d) => {
            const c = a.byChannel.find((x: any) => titleCase(x.channel) === d.label);
            return c ? `${c.sharePct}% · ADR ${money(c.adr)}` : null;
          }} />
        </Panel>
        <Panel title="Booking lead time">
          <Columns ariaLabel="Lead time distribution" data={(a?.leadTime ?? []).map((b: any) => ({ label: b.label, value: b.count }))} format={(v) => `${v} stays`} />
        </Panel>
        <Panel title="Length of stay">
          <Columns ariaLabel="Length of stay distribution" data={(a?.lengthOfStay ?? []).map((b: any) => ({ label: b.label, value: b.count }))} format={(v) => `${v} stays`} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Guest segments" description="Stays in this period">
          <BarList data={Object.entries(a?.segments ?? {}).map(([k, v]) => ({ label: titleCase(k.replace(/([A-Z])/g, '_$1')), value: v as number }))} format={(v) => num(v)} />
        </Panel>
        <Panel title="Review categories" description="Average of category ratings">
          <BarList data={(a?.reviewCategories ?? []).map((c: any) => ({ label: titleCase(c.category), value: c.avg }))} format={(v) => `${v.toFixed(2)}★`} max={5} />
        </Panel>
        <Panel title="Rating distribution">
          <Columns ariaLabel="Rating distribution" data={[...(a?.ratingDistribution ?? [])].reverse().map((r: any) => ({ label: `${r.stars}★`, value: r.count }))} format={(v) => `${v} reviews`} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="First response time" description={`Average ${minutes(a?.responseTimes?.avgResponseMinutes)} · ${pct(a?.responseTimes?.withinFiveMinutesPct)} within 5 min`} className="lg:col-span-2">
          <Columns ariaLabel="Average response time by hour (UTC)" data={(a?.responseTimes?.byHourUtc ?? []).map((h: any) => ({ label: String(h.hour), value: h.avgMinutes ?? 0 }))} format={(v) => minutes(v)} />
          <p className="mt-2 text-xs text-gray-500">By hour of the guest&apos;s message (UTC).</p>
        </Panel>
        <Panel title="What guests raised" description="Detected in conversations">
          <BarList data={(a?.insights ?? []).map((i: any) => ({ label: titleCase(i.type), value: i.count }))} format={(v) => num(v)} />
        </Panel>
      </div>

      <Panel title="Properties" description="Sorted by revenue in this period" bodyClassName="px-0 pb-0">
        <DataTable
          rowKey={(r) => r.name}
          rows={a?.byProperty ?? []}
          loading={loading}
          columns={[
            { key: 'name', header: 'Property', render: (r) => <span className="font-medium">{r.name}</span> },
            { key: 'revenue', header: 'Revenue', align: 'right', render: (r) => money(r.revenue) },
            { key: 'nights', header: 'Nights', align: 'right' },
            { key: 'occupancyPct', header: 'Occupancy', render: (r) => <div className="flex items-center gap-2 min-w-32"><Meter value={r.occupancyPct} /><span className="w-12 text-right tabular-nums text-xs">{pct(r.occupancyPct, 0)}</span></div> },
            { key: 'adr', header: 'ADR', align: 'right', render: (r) => money(r.adr) },
            { key: 'avgRating', header: 'Rating', align: 'right', render: (r) => (r.avgRating ? `${r.avgRating.toFixed(2)}★ (${r.reviews})` : '—') },
          ]}
        />
      </Panel>
    </div>
  );
}
