'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, Face, formatDay, plural, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { Fit, textLink } from '@/components/leads/bits';
import { LeadDrawer } from '@/components/leads/lead-drawer';
import { LeadForm } from '@/components/leads/lead-form';
import { usePageHeader } from '@/components/layout/page-header-context';
import { saveCsv, toCsv } from '@/lib/csv';
import { localToday } from '@/lib/dashboard-api';
import { LEAD_KINDS, LEAD_STATUSES, kindLabel, leadsApi, statusLabel, type LeadJob, type LeadList, type LeadQuery, type LeadRow, type LeadSort } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

const PAGE = 50;
const MAX_RESEARCH = 25;
const FITS = [
  { value: 'strong', label: 'Strong, 70 and up' },
  { value: 'possible', label: 'Possible, 40 to 69' },
  { value: 'weak', label: 'Weak, below 40' },
];
const FOLLOW_UPS = [
  { value: 'due', label: 'Due now' },
  { value: 'planned', label: 'Planned' },
  { value: 'none', label: 'Not planned' },
];
const COLUMNS: { label: string; key?: LeadSort; className?: string }[] = [
  { label: 'Lead', key: 'name' },
  { label: 'Place' },
  { label: 'Rentals', key: 'listings', className: 'text-right' },
  { label: 'Rating', key: 'rating', className: 'text-right' },
  { label: 'Fit', key: 'score' },
  { label: 'Stage' },
  { label: 'Follow up', key: 'followUp' },
];

/** Progress of the newest research, while it runs and until it is dismissed. */
function JobBar({ job, onClose }: { job: LeadJob; onClose: () => void }) {
  const done = job.items.filter((i) => i.status === 'done').length;
  const failed = job.items.filter((i) => i.status === 'failed');
  return (
    <div role="status" className="mb-4 rounded-2xl bg-[var(--cc-sky)] px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong>
          {job.status === 'running'
            ? `Researching ${plural(job.items.length, 'lead')}, ${done + failed.length} finished`
            : `Research finished for ${done} of ${plural(job.items.length, 'lead')}`}
        </strong>
        {job.status === 'done' ? <button type="button" onClick={onClose} className={textLink}>Close</button> : null}
      </div>
      {failed.length ? (
        <ul className="mt-1 text-[var(--cc-hot)]">
          {failed.map((i) => <li key={i.leadId}>{i.name}: {i.error}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

function Leads() {
  const router = useRouter();
  const params = useSearchParams();
  const text = params.toString();
  const get = (key: string) => params.get(key) ?? '';
  const listOf = (key: string) => get(key).split(',').filter(Boolean);
  const sort = (params.get('sort') as LeadSort) || 'score';
  const order = (params.get('order') as 'asc' | 'desc') || 'desc';
  const open = params.get('open');

  const [list, setList] = useState<LeadList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState({ text, size: PAGE });
  const [chosen, setChosen] = useState<string[]>([]);
  const [editing, setEditing] = useState<LeadRow | 'new' | null>(null);
  const [job, setJob] = useState<LeadJob | null>(null);
  const [today, setToday] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const size = count.text === text ? count.size : PAGE;

  // Opening a lead is in the address too, but must not load the list again.
  const filters = useMemo(() => {
    const p = new URLSearchParams(text);
    p.delete('open');
    return p.toString();
  }, [text]);
  const query = useMemo((): LeadQuery => {
    const p = new URLSearchParams(filters);
    const value = (key: string) => p.get(key) || undefined;
    return {
      search: value('search'), status: value('status'), kind: value('kind'), market: value('market'), fit: value('fit'),
      followUp: value('followUp'), researched: value('researched'),
      sort: (value('sort') as LeadSort) ?? 'score', order: (value('order') as 'asc' | 'desc') ?? 'desc', limit: size,
    };
  }, [filters, size]);

  const set = (patch: Record<string, string | string[]>) => {
    const next = new URLSearchParams(text);
    for (const [key, value] of Object.entries(patch)) {
      if (value.length) next.set(key, String(value));
      else next.delete(key);
    }
    router.replace(`/leads${next.size ? `?${next}` : ''}`, { scroll: false });
  };

  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    setToday(localToday());
    try {
      const next = await leadsApi.list(query);
      if (mine !== turn.current) return;
      setList(next);
      setError(null);
    } catch (e) {
      if (mine === turn.current) setError(errorMessage(e, 'The leads did not load.'));
    }
  }, [query]);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  // Pick up research that is still running, also after a reload of the page.
  useEffect(() => {
    leadsApi
      .jobs()
      .then((jobs) => setJob(jobs.find((j) => j.status === 'running') ?? null))
      .catch(() => {
        // Only the progress line is missing; each lead shows its own state.
      });
  }, []);
  const running = job?.status === 'running' ? job.id : null;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(async () => {
      const next = (await leadsApi.jobs().catch(() => null))?.find((j) => j.id === running);
      if (!next) return;
      setJob(next);
      if (next.status === 'done') void load();
    }, 2500);
    return () => clearInterval(timer);
  }, [running, load]);

  const research = async () => {
    setBusy(true);
    try {
      const { id } = await leadsApi.research(chosen);
      setJob((await leadsApi.jobs()).find((j) => j.id === id) ?? null);
      setChosen([]);
    } catch (e) {
      toast.error(errorMessage(e, 'The research did not start.'));
    } finally {
      setBusy(false);
    }
  };
  const importFile = async (picked: File) => {
    setBusy(true);
    try {
      const r = await leadsApi.import(picked);
      const skipped = [
        r.duplicates ? `${r.duplicates} already on your list` : '',
        r.unreadable ? `${r.unreadable} without a name` : '',
      ].filter(Boolean);
      toast.success(`${plural(r.added, 'lead')} added`, { description: skipped.length ? `Skipped: ${skipped.join(', ')}` : undefined });
      void load();
    } catch (e) {
      toast.error(errorMessage(e, 'The list was not imported.'));
    } finally {
      setBusy(false);
    }
  };
  const exportCsv = async () => {
    setBusy(true);
    try {
      const all = await leadsApi.list({ ...query, limit: 5000 });
      saveCsv(
        `leads-${localToday()}.csv`,
        toCsv(
          ['Company', 'Name', 'Type', 'Website', 'Email', 'Phone', 'City', 'State', 'Rentals', 'Rating', 'Fit', 'Stage', 'Last contact', 'Follow up', 'Signs', 'Notes'],
          all.data.map((r) => [
            r.company, r.name, kindLabel(r.kind), r.website, r.email, r.phone, r.city, r.state, r.listings, r.rating, r.score, statusLabel(r.status),
            r.lastContactedAt?.slice(0, 10), r.followUpOn, r.signs.map((s) => s.text).join(' '), r.notes,
          ]),
        ),
      );
      if (all.total > all.data.length) toast.warning(`The file has the first ${all.data.length} of ${all.total} leads.`);
    } catch (e) {
      toast.error(errorMessage(e, 'The file could not be made.'));
    } finally {
      setBusy(false);
    }
  };

  const actions = useMemo(
    () => (
      <Link href="/leads/find" className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90">
        <Search className="h-4 w-4" aria-hidden="true" /> Find leads
      </Link>
    ),
    [],
  );
  usePageHeader({ title: 'Leads', description: 'Owners, hosts and rental companies to win', actions });

  const s = list?.summary;
  const filtered = ['search', 'status', 'kind', 'market', 'fit', 'followUp', 'researched'].some((key) => params.get(key));
  const figures = s
    ? [
        [s.total, s.total === 1 ? 'lead' : 'leads'],
        [s.fit.strong, 'strong fits'],
        [(s.statuses.contacted ?? 0) + (s.statuses.qualified ?? 0), 'in conversation'],
        [s.statuses.won ?? 0, 'won'],
        [s.averageScore, 'average fit'],
      ]
    : [];
  const rows = list?.data ?? [];
  const allChosen = rows.length > 0 && rows.slice(0, MAX_RESEARCH).every((r) => chosen.includes(r.id));

  return (
    <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div aria-live="polite" className="mb-5 flex min-h-9 flex-wrap items-baseline gap-x-10 gap-y-2">
        {figures.map(([value, label]) => (
          <p key={label}>
            <strong className="text-2xl text-[var(--cc-num)]">{value}</strong> <span className="text-[var(--cc-mute)]">{label}</span>
          </p>
        ))}
      </div>

      {s?.due && get('followUp') !== 'due' ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--cc-sun)] px-5 py-3">
          <strong>{plural(s.due, 'lead')} to follow up now</strong>
          <button type="button" onClick={() => router.replace('/leads?followUp=due&sort=followUp&order=asc')} className={textLink}>Show them</button>
        </div>
      ) : null}
      {job ? <JobBar job={job} onClose={() => setJob(null)} /> : null}

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={get('search')} onChange={(search) => set({ search })} placeholder="Search name, company or place" className="w-72" />
        <Picker label="Stage" multiple choices={LEAD_STATUSES.map((x) => ({ ...x, count: s?.statuses[x.value] ?? 0 }))} selected={listOf('status')} onChange={(status) => set({ status })} />
        <Picker label="Type" multiple choices={LEAD_KINDS} selected={listOf('kind')} onChange={(kind) => set({ kind })} />
        <Picker label="Place" any="Everywhere" multiple choices={(s?.markets ?? []).map((m) => ({ value: m.name, label: m.name, count: m.count }))} selected={listOf('market')} onChange={(market) => set({ market })} />
        <Picker label="Fit" choices={FITS.map((f) => ({ ...f, count: s?.fit[f.value as 'strong'] }))} selected={listOf('fit')} onChange={(fit) => set({ fit })} />
        <Picker label="Follow-up" choices={FOLLOW_UPS} selected={listOf('followUp')} onChange={(followUp) => set({ followUp })} />
        <Picker label="Research" choices={[{ value: 'yes', label: 'Done' }, { value: 'no', label: 'Not done' }]} selected={listOf('researched')} onChange={(researched) => set({ researched })} />
        {filtered ? <button type="button" onClick={() => router.replace('/leads', { scroll: false })} className={cn(textLink, 'h-10 px-2')}>Clear</button> : null}
      </div>

      <div className="my-4 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-2">
        {chosen.length ? (
          <>
            <button type="button" disabled={busy || chosen.length > MAX_RESEARCH} onClick={() => void research()} className={primaryButton}>
              Research {plural(chosen.length, 'lead')}
            </button>
            <button type="button" onClick={() => setChosen([])} className={textLink}>Choose none</button>
            {chosen.length > MAX_RESEARCH ? <span className="text-[var(--cc-hot)]">Choose at most {MAX_RESEARCH} at a time.</span> : null}
          </>
        ) : (
          <>
            <span className="text-[var(--cc-mute)]">{list && filtered ? `${list.total} of ${plural(list.summary.total, 'lead')}` : ''}</span>
            <button type="button" onClick={() => setEditing('new')} className={textLink}>Add by hand</button>
            <button type="button" disabled={busy} title="CSV or Excel, up to 500 rows, with a Company or Name column" onClick={() => file.current?.click()} className={textLink}>Import a list</button>
            <button type="button" disabled={busy || !list?.total} onClick={() => void exportCsv()} className={textLink}>Download</button>
          </>
        )}
        <input
          ref={file}
          type="file"
          accept=".csv,.xlsx,.xls"
          aria-label="List of leads"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) void importFile(picked);
          }}
        />
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
          <p>{error}</p>
          <button type="button" onClick={() => void load()} className={cn(quietButton, 'mt-3')}>Try again</button>
        </div>
      ) : null}
      {!list && !error ? <Empty>Loading the leads…</Empty> : null}
      {list && !rows.length ? (
        <div className="rounded-2xl bg-[var(--cc-card)] p-6">
          <h2 className="text-lg font-bold">{filtered ? 'No leads match these filters' : 'No leads yet'}</h2>
          <p className="mt-1">Let the AI search the web for hosts and rental companies that could use your help.</p>
          <Link href="/leads/find" className={cn(primaryButton, 'mt-4')}>Find leads</Link>
        </div>
      ) : null}
      {rows.length ? (
        <div className="overflow-x-auto rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)]">
          <table className="w-full min-w-[62rem] text-left">
            <thead>
              <tr className="text-sm text-[var(--cc-mute)]">
                <th className="w-12 py-3 pl-5">
                  <input
                    type="checkbox"
                    aria-label="Choose the leads shown"
                    checked={allChosen}
                    onChange={() => setChosen(allChosen ? [] : rows.slice(0, MAX_RESEARCH).map((r) => r.id))}
                    className="h-4 w-4 accent-[#0e7c86]"
                  />
                </th>
                {COLUMNS.map((c) => (
                  <th key={c.label} scope="col" aria-sort={c.key === sort ? (order === 'asc' ? 'ascending' : 'descending') : undefined} className={cn('px-4 py-3 font-semibold', c.className)}>
                    {c.key ? (
                      <button type="button" onClick={() => set({ sort: c.key ?? '', order: c.key === sort && order === 'desc' ? 'asc' : 'desc' })} className="inline-flex items-center gap-1 hover:text-[var(--cc-ink)]">
                        {c.label}
                        {c.key === sort ? order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                      </button>
                    ) : c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-lead={r.id} onClick={() => set({ open: r.id })} className="cursor-pointer border-t border-[var(--cc-line)] hover:bg-[var(--cc-sky)]">
                  <td className="py-3 pl-5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Choose ${r.company ?? r.name}`}
                      checked={chosen.includes(r.id)}
                      onChange={() => setChosen((all) => (all.includes(r.id) ? all.filter((x) => x !== r.id) : [...all, r.id]))}
                      className="h-4 w-4 accent-[#0e7c86]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <Face name={r.company ?? r.name} />
                      <span className="min-w-0">
                        <button type="button" className="block max-w-72 truncate text-left font-semibold hover:underline">{r.company ?? r.name}</button>
                        <span className="block max-w-72 truncate text-sm text-[var(--cc-mute)]">{[r.company && r.name !== r.company ? r.name : '', kindLabel(r.kind)].filter(Boolean).join(', ')}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3">{r.market ?? r.city}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.listings}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.rating}</td>
                  <td className="px-4 py-3">
                    <Fit score={r.score} />
                    {r.researchedAt ? <span className="mt-1 block text-sm text-[var(--cc-mute)]">Researched</span> : null}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.suppressed ? <strong className="text-[var(--cc-hot)]">Do not contact</strong> : statusLabel(r.status)}</td>
                  <td className={cn('py-3 pr-5 pl-4 whitespace-nowrap', r.followUpOn && r.followUpOn <= today && 'font-semibold text-[var(--cc-hot)]')}>
                    {r.followUpOn ? (r.followUpOn === today ? 'Today' : formatDay(r.followUpOn)) : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {list && rows.length < list.total ? (
        <div className="pt-5 text-center">
          <button type="button" onClick={() => setCount({ text, size: size + PAGE })} className={quietButton}>Show more</button>
          <p className="mt-2 text-sm text-[var(--cc-mute)]">{rows.length} of {list.total}</p>
        </div>
      ) : null}

      {open && !editing ? <LeadDrawer key={open} id={open} onClose={() => set({ open: '' })} onChanged={() => void load()} onEdit={setEditing} /> : null}
      {editing ? <LeadForm lead={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => void load()} /> : null}
    </div>
  );
}

export default function LeadsPage() {
  return (
    <Suspense>
      <Leads />
    </Suspense>
  );
}
