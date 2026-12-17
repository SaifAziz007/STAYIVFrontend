'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, BellRing, Clock, Info, MessageCircle, RefreshCw, Siren } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { opsApi } from '@/lib/ops-api';
import { cn } from '@/lib/utils';
import { Panel, RangePicker, StatCard, StatusPill, rangeFor, type DateRange } from '@/components/ops/ui';
import { BarList, TrendChart } from '@/components/ops/charts';
import { useLoad } from '@/components/ops/use-records';
import { ago, compactMoney, date, minutes, money, num, pct, titleCase } from '@/components/ops/format';

const ALERT_ICON = { critical: Siren, warning: AlertTriangle, info: Info } as const;
const ALERT_TONE = {
  critical: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200',
  warning: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
  info: 'border-gray-200 bg-gray-50 text-gray-800 dark:border-border dark:bg-muted/30 dark:text-foreground',
} as const;

export default function CommandCenterPage() {
  const [range, setRange] = useState<DateRange>(() => rangeFor('7d'));
  const { data: d, loading, reload } = useLoad<any>(() => opsApi.dashboard({ from: range.from, to: range.to }), [range.from, range.to]);

  const actions = useMemo(
    () => (
      <Button variant="outline" size="sm" onClick={() => reload()}>
        <RefreshCw /> Refresh
      </Button>
    ),
    [reload],
  );
  usePageHeader({ title: 'Command center', description: 'Everything that needs attention, and how the business is doing', actions });

  const k = d?.kpis;
  const c = d?.guestComms;
  const o = d?.operations;
  const days = d?.range?.days ?? 7;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RangePicker value={range} onChange={setRange} />
        {d && <span className="text-xs text-gray-500">Compared with the previous {days} day{days > 1 ? 's' : ''}</span>}
      </div>

      {/* Alerts first: what needs a human now */}
      {d?.alerts?.length > 0 && (
        <div className="grid gap-2 md:grid-cols-2">
          {d.alerts.slice(0, 8).map((a: any, i: number) => {
            const Icon = ALERT_ICON[a.level as keyof typeof ALERT_ICON] ?? Info;
            return (
              <Link key={i} href={a.href} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2 text-sm hover:shadow-sm', ALERT_TONE[a.level as keyof typeof ALERT_TONE])}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="font-medium">{a.title}</span>
                {a.detail && <span className="truncate text-xs opacity-80">{a.detail}</span>}
                <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0 opacity-60" />
              </Link>
            );
          })}
        </div>
      )}

      {/* Guest communication */}
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Guest communication</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Avg first response" value={loading && !d ? '…' : minutes(c?.avgResponseMinutes)} sub={`median ${minutes(c?.medianResponseMinutes)}`}
            delta={c?.avgResponseMinutes && c?.prevAvgResponseMinutes ? ((c.avgResponseMinutes - c.prevAvgResponseMinutes) / c.prevAvgResponseMinutes) * 100 : null} deltaGoodWhen="down" icon={<Clock className="h-4 w-4" />} />
          <StatCard label="Late responses" value={num(c?.lateResponses)} sub={`over ${c?.lateThresholdMinutes ?? 30} min`} tone={c?.lateResponses > 10 ? 'amber' : undefined} />
          <StatCard label="Awaiting reply" value={num(c?.awaitingReply)} sub={`${num(c?.waitingOverHour)} over 1h`} href="/chats/all?messageStatuses=awaiting_reply&sort=needs_reply" tone={c?.waitingOverHour ? 'amber' : undefined} icon={<MessageCircle className="h-4 w-4" />} />
          <StatCard label="Critical chats" value={num(c?.criticalChats)} href="/chats/all?priorities=critical" tone={c?.criticalChats ? 'red' : undefined} icon={<BellRing className="h-4 w-4" />} />
          <StatCard label="Troubleshooting offered" value={num(c?.troubleshootingOffered)} sub="wifi, locks, AC…" href="/insights?type=troubleshooting" />
          <StatCard label="Possible refund requests" value={num(c?.refundRequests)} sub={`${num(c?.openRefundRequests)} open`} href="/insights?type=refund_request" tone={c?.openRefundRequests ? 'amber' : undefined} />
        </div>
      </section>

      {/* Revenue & occupancy */}
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Performance</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Revenue (earned)" value={money(k?.revenue)} delta={k?.revenueChangePct} href="/analytics" />
          <StatCard label="Occupancy" value={pct(k?.occupancyPct)} sub={k ? `${k.occupancyChangePts >= 0 ? '+' : ''}${num(k.occupancyChangePts, 1)} pts` : undefined} />
          <StatCard label="ADR" value={money(k?.adr)} delta={k?.adrChangePct} />
          <StatCard label="RevPAR" value={money(k?.revpar)} />
          <StatCard label="New bookings" value={num(k?.bookingsMade)} sub={`${num(k?.cancellations)} cancelled`} href="/reservations" />
          <StatCard label="Upsell & add-on revenue" value={money((d?.money?.addonRevenue ?? 0) + (d?.money?.upsellRevenue ?? 0))} sub={`${num(k?.upsellsWon)} upsells won`} href="/upsells" />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Revenue per night" description="Earned revenue by stay night" className="xl:col-span-2">
          <TrendChart ariaLabel="Revenue per night" data={(d?.series ?? []).map((s: any) => ({ label: s.date, value: s.revenue }))} format={compactMoney} formatLabel={(l) => date(l)} />
        </Panel>
        <Panel title="Waiting on us" description="Guests who wrote last, oldest first" actions={<Link href="/chats/all?messageStatuses=awaiting_reply&sort=needs_reply" className="text-xs text-blue-600 hover:underline">Open inbox</Link>}>
          {d?.awaiting?.length ? (
            <ul className="divide-y divide-gray-100 dark:divide-border">
              {d.awaiting.map((a: any) => (
                <li key={a.id}>
                  <Link href={`/chats/conversation/${encodeURIComponent(a.conversationId ?? a.id)}`} className="flex items-center gap-2 py-2 text-sm hover:text-blue-700">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{a.guestName ?? 'Guest'}</span>
                      <span className="block truncate text-xs text-gray-500">{a.priorityReason ?? a.propertyName}</span>
                    </span>
                    {a.priority && a.priority !== 'normal' && <StatusPill value={a.priority} />}
                    <span className="shrink-0 text-xs text-gray-500">{ago(a.lastMessageAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-gray-500">{loading ? 'Loading…' : 'Inbox zero — nobody is waiting.'}</p>
          )}
        </Panel>
      </div>

      {/* Operations */}
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Operations</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Open issues" value={num(o?.openIssues)} sub={`${num(o?.issuesOpened)} new · ${num(o?.issuesResolved)} resolved`} href="/issues" />
          <StatCard label="Avg resolution time" value={o?.avgResolutionHours != null ? `${num(o.avgResolutionHours, 1)} h` : '—'} />
          <StatCard label="Potential negative reviews" value={num(c?.openReviewRisks)} sub={`${num(c?.potentialNegativeReviews)} detected`} href="/reviews/tracker" tone={c?.openReviewRisks ? 'amber' : undefined} />
          <StatCard label="Pending payments" value={money(d?.money?.pendingAmount)} sub={`${num(d?.money?.pendingPayments)} open · ${num(d?.money?.pendingDeposits)} deposits`} href="/pending-payments" />
          <StatCard label="Flagged cleanings" value={num(o?.flaggedCleanings)} sub="AI photo inspection" href="/cleaning?status=flagged" tone={o?.flaggedCleanings ? 'amber' : undefined} />
          <StatCard label="Device alerts" value={num((o?.deviceAlerts ?? 0) + (o?.devicesOffline ?? 0) + (o?.lowBattery?.length ?? 0))} sub={`${num(o?.lowBattery?.length)} low battery`} href="/devices" />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={`Arrivals today (${o?.arrivalsToday?.length ?? 0})`} description={`${num(o?.inHouse)} stays in house`}>
          <StayList rows={o?.arrivalsToday} timeKey="checkIn" flag={(r) => (r.earlyCheckin ? 'Early check-in' : null)} />
        </Panel>
        <Panel title={`Departures today (${o?.departuresToday?.length ?? 0})`} description={Object.entries(o?.cleaningToday ?? {}).map(([s, n]) => `${n} ${titleCase(s).toLowerCase()}`).join(' · ') || 'Cleanings scheduled from checkouts'}>
          <StayList rows={o?.departuresToday} timeKey="checkOut" flag={(r) => (r.lateCheckout ? 'Late checkout' : null)} />
        </Panel>
        <Panel title="Urgent & high issues" actions={<Link href="/issues" className="text-xs text-blue-600 hover:underline">All issues</Link>}>
          {o?.urgentIssues?.length ? (
            <ul className="space-y-2">
              {o.urgentIssues.map((i: any) => (
                <li key={i.id} className="text-sm">
                  <div className="flex items-center gap-2"><StatusPill value={i.severity} /><span className="truncate font-medium">{i.title}</span></div>
                  <div className="ml-1 mt-0.5 text-xs text-gray-500">{i.propertyName}{i.assigneeName ? ` · ${i.assigneeName}` : ' · unassigned'} · {ago(i.createdAt)}</div>
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-gray-500">No urgent issues.</p>}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Reviews this period" description={d?.reviews ? `${num(d.reviews.count)} reviews` : undefined} actions={<Link href="/reviews/tracker" className="text-xs text-blue-600 hover:underline">Tracker</Link>}>
          <div className="grid grid-cols-3 gap-3 text-center">
            <Mini label="Avg rating" value={d?.reviews?.avgRating != null ? `${num(d.reviews.avgRating, 2)}★` : '—'} />
            <Mini label="3★ or less" value={num(d?.reviews?.negative)} />
            <Mini label="Need a response" value={num(d?.reviews?.unrespondedNegative)} />
          </div>
        </Panel>
        <Panel title="Inquiries" actions={<Link href="/inquiries/follow-ups" className="text-xs text-blue-600 hover:underline">Follow-ups</Link>}>
          <div className="grid grid-cols-2 gap-3 text-center">
            <Mini label="New this period" value={num(d?.inquiries?.new)} />
            <Mini label="Waiting for reply" value={num(d?.inquiries?.unanswered)} />
          </div>
        </Panel>
        <Panel title="Low batteries" actions={<Link href="/devices" className="text-xs text-blue-600 hover:underline">Devices</Link>}>
          <BarList data={(o?.lowBattery ?? []).map((b: any) => ({ label: `${b.propertyName} · ${b.name}`, value: b.battery }))} format={(v) => `${v}%`} max={100} />
        </Panel>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 dark:bg-muted/30 py-3">
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

function StayList({ rows, timeKey, flag }: { rows?: any[]; timeKey: string; flag: (r: any) => string | null }) {
  if (!rows?.length) return <p className="py-6 text-center text-sm text-gray-500">None today.</p>;
  return (
    <ul className="divide-y divide-gray-100 dark:divide-border">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/chats/conversation/${encodeURIComponent(r.conversationId ?? r.id)}`} className="flex items-center gap-2 py-2 text-sm hover:text-blue-700">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{r.guestName ?? 'Guest'}</span>
              <span className="block truncate text-xs text-gray-500">{r.propertyName} · {titleCase(r.platform)}</span>
            </span>
            {flag(r) && <StatusPill value="new" label={flag(r)!} />}
            <span className="text-xs text-gray-500">{new Date(r[timeKey]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
