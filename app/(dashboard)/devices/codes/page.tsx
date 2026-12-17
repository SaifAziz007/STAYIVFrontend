'use client';

import { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { ActionButton, Drawer, Select, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { date, titleCase } from '@/components/ops/format';
import { Button } from '@/components/ui/button';
import { useLoad } from '@/components/ops/use-records';

export default function AccessCodesPage() {
  const [tick, setTick] = useState(0);
  const [issuing, setIssuing] = useState(false);
  const actions = useMemo(() => <Button size="sm" onClick={() => setIssuing(true)}><KeyRound /> Issue code</Button>, []);
  usePageHeader({ title: 'Access codes', description: 'Guest door codes, valid from check-in to checkout and revoked automatically after', actions });
  return (
    <>
      <RecordsView
        resource="access-codes"
        reloadKey={tick}
        searchPlaceholder="Search guest or property…"
        defaultSort={{ field: 'startsAt', order: 'asc' }}
        filters={[{ key: 'status', label: 'Status', options: ['scheduled', 'active', 'expired', 'revoked'].map((v) => ({ value: v, label: titleCase(v) })) }, { key: 'propertyName', label: 'Property', format: (v) => v }]}
        columns={[
          { key: 'guestName', header: 'Guest', render: (r) => <span className="font-medium">{r.guestName}</span> },
          { key: 'propertyName', header: 'Property' },
          { key: 'code', header: 'Code', render: (r) => <span className="font-mono text-base tracking-widest">{r.code}</span> },
          { key: 'startsAt', header: 'Valid', sortable: true, render: (r) => `${date(r.startsAt, true)} → ${date(r.endsAt, true)}` },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
          { key: '_a', header: '', align: 'right', render: (r) => ['scheduled', 'active'].includes(r.status) ? <ActionButton variant="ghost" onClick={async () => { await recordsApi.update('access-codes', r.id, { status: 'revoked' }); toast.success('Code revoked'); setTick((t) => t + 1); }}>Revoke</ActionButton> : null },
        ]}
      />
      {issuing && <IssueDrawer onClose={() => setIssuing(false)} onDone={() => { setIssuing(false); setTick((t) => t + 1); }} />}
    </>
  );
}

function IssueDrawer({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [res, setRes] = useState('');
  const { data } = useLoad(() => recordsApi.list('reservations', { checkOut_from: new Date().toISOString(), status_not: 'cancelled', sort: 'checkIn', order: 'asc', limit: 100 }), []);
  return (
    <Drawer open onClose={onClose} title="Issue a door code" subtitle="Uses the last 4 digits of the guest's phone when available"
      footer={<ActionButton variant="default" disabled={!res} onClick={async () => { const c: any = await opsApi.accessCode(res); toast.success(`Code ${c.code} issued for ${c.guestName}`); onDone(); }}>Issue code</ActionButton>}>
      <Select className="w-full" value={res} onChange={setRes} placeholder="Choose an upcoming stay…" options={(data?.data ?? []).map((r: any) => ({ value: r.id, label: `${r.guestName} · ${r.propertyName} · ${date(r.checkIn)}` }))} />
    </Drawer>
  );
}
