'use client';

import Link from 'next/link';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { opsApi } from '@/lib/ops-api';
import { Panel, StatusPill } from '@/components/ops/ui';
import { useLoad } from '@/components/ops/use-records';
import { ago } from '@/components/ops/format';
import { cn } from '@/lib/utils';

const ORDER = ['Management', 'Virtual assistants', 'Operations', 'Maintenance', 'Cleaners'];
const DOT = { online: 'bg-emerald-500', away: 'bg-amber-400', offline: 'bg-gray-300 dark:bg-gray-600' } as const;

export default function TeamDirectoryPage() {
  usePageHeader({ title: 'Team', description: 'Who is online, what they are working on, and the owners you manage for' });
  const { data } = useLoad<any>(() => opsApi.team(), []);
  const members = data?.members ?? [];
  const groups = ORDER.map((g) => ({ name: g, members: members.filter((m: any) => m.group === g) })).filter((g) => g.members.length);
  const online = members.filter((m: any) => m.presence === 'online').length;

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600 dark:text-muted-foreground"><span className="inline-block h-2 w-2 rounded-full bg-emerald-500 mr-1.5" />{online} of {members.length} online now</p>
      {groups.map((g) => (
        <section key={g.name}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{g.name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {g.members.map((m: any) => (
              <div key={m.id} className="rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card p-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950 text-sm font-semibold text-blue-700 dark:text-blue-300">{m.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2)}</div>
                    <span className={cn('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-card', DOT[m.presence as keyof typeof DOT])} title={m.presence} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-medium">{m.name}</div>
                    <div className="truncate text-xs text-gray-500">{m.jobTitle ?? m.role.replace('_', ' ').toLowerCase()}</div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-gray-500">{m.presence === 'online' ? 'Online now' : m.lastSeenAt ? `Last seen ${ago(m.lastSeenAt)}` : 'Never signed in'}</div>
                <div className="mt-3 grid grid-cols-3 gap-1 text-center">
                  <Work label="Chats" value={m.workload.chatsAwaiting} href={`/chats/all?assignedTo=${m.id}`} />
                  <Work label="Issues" value={m.workload.openIssues} href={`/issues?assigneeId=${m.id}`} />
                  <Work label="Cleans" value={m.workload.cleaningsToday} href={`/cleaning?cleanerName=${encodeURIComponent(m.name)}`} />
                </div>
                <div className="mt-3 flex gap-1">
                  <Link href="/team-chat" className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border text-xs hover:bg-gray-50 dark:hover:bg-muted"><MessageSquare className="h-3.5 w-3.5" /> Message</Link>
                  <a href={`mailto:${m.email}`} className="inline-flex h-7 w-8 items-center justify-center rounded-md border hover:bg-gray-50 dark:hover:bg-muted" aria-label="Email"><Mail className="h-3.5 w-3.5" /></a>
                  {m.phone && <a href={`tel:${m.phone}`} className="inline-flex h-7 w-8 items-center justify-center rounded-md border hover:bg-gray-50 dark:hover:bg-muted" aria-label="Call"><Phone className="h-3.5 w-3.5" /></a>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      {data?.owners?.length > 0 && (
        <Panel title={`Owners (${data.owners.length})`} actions={<Link href="/owners" className="text-xs text-blue-600 hover:underline">Owner module</Link>}>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {data.owners.map((o: any) => (
              <div key={o.id} className="flex items-center justify-between rounded-lg border border-gray-100 dark:border-border px-3 py-2 text-sm">
                <div className="min-w-0"><div className="truncate font-medium">{o.name}</div><div className="truncate text-xs text-gray-500">{o.properties} propert{o.properties === 1 ? 'y' : 'ies'} · {o.email}</div></div>
                <StatusPill value={o.status} />
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

function Work({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="rounded-md bg-gray-50 dark:bg-muted/30 py-1.5 hover:bg-blue-50 dark:hover:bg-muted">
      <div className={cn('text-base font-semibold tabular-nums', value ? 'text-gray-900 dark:text-foreground' : 'text-gray-400')}>{value}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </Link>
  );
}
