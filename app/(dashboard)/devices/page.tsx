'use client';

import { useMemo, useState } from 'react';
import { BatteryLow, Camera, Cpu, Flame, Lock, Plus, Thermometer, Volume2, Wifi } from 'lucide-react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { RecordFormDrawer } from '@/components/ops/record-form';
import { ActionButton, Drawer, Field, StatCard, StatusPill } from '@/components/ops/ui';
import { RecordsView } from '@/components/ops/records-view';
import { useLoad } from '@/components/ops/use-records';
import { ago, num, titleCase } from '@/components/ops/format';

const KIND_ICON: Record<string, typeof Lock> = { lock: Lock, camera: Camera, noise_sensor: Volume2, thermostat: Thermometer, smoke_co: Flame, hub: Wifi };
const COMMANDS: Record<string, { cmd: string; label: string; value?: number }[]> = {
  lock: [{ cmd: 'lock', label: 'Lock' }, { cmd: 'unlock', label: 'Unlock' }, { cmd: 'refresh', label: 'Refresh' }],
  camera: [{ cmd: 'snapshot', label: 'Snapshot' }, { cmd: 'reboot', label: 'Reboot' }],
  noise_sensor: [{ cmd: 'silence', label: 'Clear alert' }, { cmd: 'test', label: 'Test' }],
  thermostat: [{ cmd: 'set_temperature', label: 'Set 72°F', value: 72 }, { cmd: 'set_temperature', label: 'Eco 66°F', value: 66 }],
  smoke_co: [{ cmd: 'test', label: 'Self-test' }, { cmd: 'silence', label: 'Silence' }],
  hub: [{ cmd: 'reboot', label: 'Reboot' }, { cmd: 'refresh', label: 'Refresh' }],
};

export default function DevicesPage() {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<any | null>(null);
  const [edit, setEdit] = useState<any | null>(null);
  const actions = useMemo(() => <Button size="sm" onClick={() => setEdit({})}><Plus /> Add device</Button>, []);
  usePageHeader({ title: 'Devices', description: 'Smart locks, cameras, noise sensors and thermostats across every property', actions });
  const { data: status } = useLoad(() => recordsApi.aggregate('devices', { groupBy: 'status' }), [tick]);
  const { data: low } = useLoad(() => recordsApi.list('devices', { battery_to: 19, limit: 1 }), [tick]);
  const { data: kinds } = useLoad(() => recordsApi.aggregate('devices', { groupBy: 'kind' }), [tick]);
  const count = (s: string) => status?.groups.find((g: any) => g.status === s)?.count ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Devices" value={num(status?.groups.reduce((a: number, g: any) => a + g.count, 0))} sub={kinds?.groups.map((g: any) => `${g.count} ${titleCase(g.kind).toLowerCase()}`).slice(0, 3).join(' · ')} />
        <StatCard label="Online" value={num(count('online'))} />
        <StatCard label="Alerts" value={num(count('alert'))} tone={count('alert') ? 'red' : undefined} />
        <StatCard label="Offline" value={num(count('offline'))} tone={count('offline') ? 'amber' : undefined} />
        <StatCard label="Battery below 20%" value={num(low?.total)} tone={low?.total ? 'amber' : undefined} icon={<BatteryLow className="h-4 w-4" />} />
      </div>
      <RecordsView
        resource="devices"
        reloadKey={tick}
        onRowClick={setOpen}
        searchPlaceholder="Search property, device, event…"
        defaultSort={{ field: 'propertyName', order: 'asc' }}
        filters={[
          { key: 'kind', label: 'Type' },
          { key: 'status', label: 'Status', options: ['online', 'alert', 'offline'].map((v) => ({ value: v, label: titleCase(v) })) },
          { key: 'battery_to', label: 'Battery', options: [{ value: '19', label: 'Below 20%' }, { value: '49', label: 'Below 50%' }] },
          { key: 'provider', label: 'Brand' },
          { key: 'propertyName', label: 'Property', format: (v) => v },
        ]}
        rowClassName={(r) => (r.status === 'alert' || (r.battery != null && r.battery < 20) ? 'bg-amber-50/40 dark:bg-amber-950/10' : undefined)}
        columns={[
          { key: 'name', header: 'Device', render: (r) => { const I = KIND_ICON[r.kind] ?? Cpu; return <div className="flex items-center gap-2"><I className="h-4 w-4 text-gray-400" /><div><div className="font-medium">{r.name}</div><div className="text-xs text-gray-500">{titleCase(r.provider)} {r.model}</div></div></div>; } },
          { key: 'propertyName', header: 'Property', sortable: true, render: (r) => <div><div>{r.propertyName}</div><div className="text-xs text-gray-500">{r.location}</div></div> },
          { key: 'battery', header: 'Battery', align: 'right', sortable: true, render: (r) => r.battery == null ? <span className="text-gray-400">Wired</span> : <span className={r.battery < 20 ? 'font-semibold text-red-600' : ''}>{r.battery}%</span> },
          { key: 'lastEvent', header: 'Last event', render: (r) => <div><div className="text-sm">{r.lastEvent ?? '—'}</div><div className="text-xs text-gray-500">{ago(r.lastEventAt)}</div></div> },
          { key: 'status', header: 'Status', render: (r) => <StatusPill value={r.status} /> },
        ]}
      />
      {open && (
        <Drawer open onClose={() => setOpen(null)} title={open.name} subtitle={`${open.propertyName} · ${open.location ?? ''}`}
          footer={<Button variant="outline" size="sm" onClick={() => { setEdit(open); setOpen(null); }}>Edit device</Button>}>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Type">{titleCase(open.kind)}</Field>
            <Field label="Brand">{titleCase(open.provider)} {open.model}</Field>
            <Field label="Status"><StatusPill value={open.status} /></Field>
            <Field label="Battery">{open.battery == null ? 'Wired' : `${open.battery}%`}</Field>
            <Field label="Last event">{open.lastEvent ?? '—'}</Field>
            <Field label="When">{ago(open.lastEventAt)}</Field>
          </div>
          <div>
            <div className="mb-2 text-xs font-medium text-gray-500">Controls</div>
            <div className="flex flex-wrap gap-2">
              {(COMMANDS[open.kind] ?? [{ cmd: 'refresh', label: 'Refresh' }]).map((c) => (
                <ActionButton key={c.label} onClick={async () => {
                  if (c.cmd === 'unlock' && !confirm(`Unlock ${open.name} at ${open.propertyName}?`)) return;
                  const r = await opsApi.deviceCommand(open.id, c.cmd, c.value);
                  toast.success(r.message);
                  setOpen((r as any).device);
                  setTick((t) => t + 1);
                }}>{c.label}</ActionButton>
              ))}
            </div>
          </div>
          {open.settings && <Field label="Settings"><pre className="rounded-md bg-gray-50 dark:bg-muted/30 p-2 text-xs">{JSON.stringify(open.settings, null, 2)}</pre></Field>}
        </Drawer>
      )}
      <RecordFormDrawer
        resource="devices"
        record={edit}
        title={edit?.id ? 'Edit device' : 'Add device'}
        onClose={() => setEdit(null)}
        onSaved={() => { toast.success('Saved'); setEdit(null); setTick((t) => t + 1); }}
        defaults={{ status: 'online' }}
        fields={[
          { key: 'name', label: 'Name', required: true },
          { key: 'kind', label: 'Type', type: 'select', options: Object.keys(KIND_ICON), required: true },
          { key: 'provider', label: 'Brand', type: 'select', options: ['august', 'schlage', 'yale', 'igloohome', 'remotelock', 'ring', 'arlo', 'minut', 'noiseaware', 'nest', 'ecobee'], required: true },
          { key: 'model', label: 'Model' },
          { key: 'propertyName', label: 'Property' },
          { key: 'location', label: 'Location in home' },
          { key: 'battery', label: 'Battery %', type: 'number' },
          { key: 'status', label: 'Status', type: 'select', options: ['online', 'offline', 'alert'] },
        ]}
      />
    </div>
  );
}
