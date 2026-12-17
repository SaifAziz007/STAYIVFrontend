'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi, recordsApi } from '@/lib/ops-api';
import { ActionButton, StatusPill } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { ago, titleCase } from '@/components/ops/format';

const CATALOG: { provider: string; name: string; category: string; blurb: string }[] = [
  { provider: 'august', name: 'August / Yale', category: 'locks', blurb: 'Auto guest codes, lock events' },
  { provider: 'schlage', name: 'Schlage Encode', category: 'locks', blurb: 'Wi-Fi deadbolts' },
  { provider: 'igloohome', name: 'igloohome', category: 'locks', blurb: 'Offline algoPIN codes' },
  { provider: 'remotelock', name: 'RemoteLock', category: 'locks', blurb: 'Multi-brand lock platform' },
  { provider: 'ring', name: 'Ring', category: 'cameras', blurb: 'Doorbells and exterior cameras' },
  { provider: 'arlo', name: 'Arlo', category: 'cameras', blurb: 'Exterior cameras' },
  { provider: 'minut', name: 'Minut', category: 'noise', blurb: 'Noise, occupancy, smoking' },
  { provider: 'noiseaware', name: 'NoiseAware', category: 'noise', blurb: 'Noise monitoring' },
  { provider: 'nest', name: 'Google Nest', category: 'climate', blurb: 'Thermostats' },
  { provider: 'ecobee', name: 'ecobee', category: 'climate', blurb: 'Thermostats and sensors' },
];

export default function DeviceIntegrationsPage() {
  usePageHeader({ title: 'Device integrations', description: 'Connect lock, camera, noise and climate accounts so devices and codes sync automatically' });
  const { data, reload } = useLoad(() => recordsApi.list('device-integrations', { limit: 100 }), []);
  const connected = new Map((data?.data ?? []).map((i: any) => [i.provider, i]));
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {CATALOG.map((c) => {
        const i: any = connected.get(c.provider);
        return (
          <div key={c.provider} className="flex flex-col rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div><div className="font-semibold">{c.name}</div><div className="text-xs text-gray-500">{titleCase(c.category)} · {c.blurb}</div></div>
              {i ? <StatusPill value={i.status} /> : <StatusPill value="disabled" label="Not connected" />}
            </div>
            {i && <div className="mt-3 text-xs text-gray-500">{i.accountName ?? 'Connected account'} · synced {ago(i.lastSyncAt)}</div>}
            <div className="mt-auto pt-4">
              <ActionButton onClick={async () => { const r = await opsApi.connectIntegration(c.provider, c.category, i?.accountName ?? undefined); toast.success(r.message); reload(); }}>
                {i ? 'Sync now' : 'Connect'}
              </ActionButton>
            </div>
          </div>
        );
      })}
    </div>
  );
}
