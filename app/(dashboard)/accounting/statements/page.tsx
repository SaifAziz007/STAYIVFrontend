'use client';

import { useEffect, useState } from 'react';
import { Printer, Send } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { ActionButton, DataTable, Panel, Select, StatCard, StatusPill } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { date, money, titleCase } from '@/components/ops/format';

const months = () => Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return d.toISOString().slice(0, 7); });

export default function StatementsPage() {
  usePageHeader({ title: 'Owner statements', description: 'Monthly statement per owner: income, fees, expenses, management fee and payout' });
  const { data: owners } = useLoad(() => recordsApi.list('owners', { limit: 100, sort: 'name', order: 'asc' }), []);
  const [ownerId, setOwnerId] = useState('');
  const [month, setMonth] = useState(months()[1]);
  useEffect(() => { if (!ownerId && owners?.data?.length) setOwnerId(owners.data[0].id); }, [owners, ownerId]);
  const { data: st, loading } = useLoad<any>(() => (ownerId ? opsApi.ownerStatement(ownerId, month) : Promise.resolve(null)), [ownerId, month]);
  const t = st?.totals;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Select ariaLabel="Owner" value={ownerId} onChange={setOwnerId} options={(owners?.data ?? []).map((o: any) => ({ value: o.id, label: o.name }))} className="min-w-56" />
        <Select ariaLabel="Month" value={month} onChange={setMonth} options={months().map((m) => ({ value: m, label: new Date(`${m}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }))} />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}><Printer /> Print / PDF</Button>
          <ActionButton variant="default" disabled={!st} onClick={async () => { const r: any = await opsApi.sendStatement(ownerId, month); toast.success(r.simulated ? 'Statement sent (demo — no email left StayIV)' : 'Statement sent'); }}><Send /> Send to owner</ActionButton>
        </div>
      </div>
      {st && (
        <>
          <div>
            <h2 className="text-lg font-semibold">{st.owner.name}{st.owner.company ? ` · ${st.owner.company}` : ''}</h2>
            <p className="text-sm text-gray-500">{new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} · {st.properties.map((p: any) => p.name).join(', ')} · management fee {st.owner.managementFeePct}%</p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Gross income" value={money(t.gross)} />
            <StatCard label="Channel & card fees" value={money(t.fees)} />
            <StatCard label="Expenses" value={money(t.expenses)} />
            <StatCard label="Net" value={money(t.net)} />
            <StatCard label="Management fee" value={money(t.managementFee)} />
            <StatCard label="Owner payout" value={money(t.ownerPayout)} sub={st.payout ? `${titleCase(st.payout.status)} ${date(st.payout.date)}` : 'not paid yet'} />
          </div>
          <Panel title="Statement lines" bodyClassName="px-0 pb-0">
            <DataTable rows={st.lines} loading={loading} columns={[
              { key: 'date', header: 'Date', render: (r: any) => date(r.date) },
              { key: 'propertyName', header: 'Property' },
              { key: 'description', header: 'Description', render: (r: any) => r.description ?? titleCase(r.category) },
              { key: 'category', header: 'Category', render: (r: any) => titleCase(r.category) },
              { key: 'channel', header: 'Channel', render: (r: any) => (r.channel ? titleCase(r.channel) : '—') },
              { key: 'amount', header: 'Amount', align: 'right', render: (r: any) => <span className={r.amount < 0 ? 'text-red-600' : ''}>{money(r.amount, { cents: true })}</span> },
              { key: 'status', header: '', render: (r: any) => <StatusPill value={r.status} /> },
            ]} />
          </Panel>
        </>
      )}
      {!st && !loading && <p className="text-sm text-gray-500">Choose an owner.</p>}
    </div>
  );
}
