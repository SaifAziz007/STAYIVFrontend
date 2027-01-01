'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { elapsed, Empty, plural, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { Fit, Signs, Source, textLink } from '@/components/leads/bits';
import { LeadDrawer } from '@/components/leads/lead-drawer';
import { LeadForm } from '@/components/leads/lead-form';
import { inputClass } from '@/components/teamwork/shared';
import { usePageHeader } from '@/components/layout/page-header-context';
import { kindLabel, leadsApi, type FoundLead, type LeadRow, type LeadSearch, type SearchRow } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

const EXAMPLES = [
  'Small rental managers in Nashville with low ratings or bad recent reviews',
  'Cabin hosts near Gatlinburg whose guests complain about dirty homes',
  'Beach rental companies in Destin that are slow to answer guests',
  'Which of my saved leads should I contact first, and why?',
];

function Find({ lead, busy, onSave, onOpen }: { lead: FoundLead; busy: boolean; onSave: () => void; onOpen: () => void }) {
  const about = [kindLabel(lead.kind), [lead.city, lead.state].filter(Boolean).join(', '), lead.rating ? `rated ${lead.rating}` : '', lead.listings ? plural(lead.listings, 'rental') : ''];
  return (
    <li className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-lg leading-snug font-bold">{lead.name}</h3>
          <p className="text-[var(--cc-mute)]">{about.filter(Boolean).join(', ')}</p>
        </div>
        <Fit score={lead.fit} />
      </div>
      <p className="mt-3">{lead.why}</p>
      {lead.signs.length ? <div className="mt-3"><Signs signs={lead.signs} /></div> : null}
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 break-words">
        <Source url={lead.website} />
        {lead.contactName ? <span>{lead.contactName}</span> : null}
        {lead.email ? <span>{lead.email}</span> : null}
        {lead.phone ? <span>{lead.phone}</span> : null}
      </p>
      <div className="mt-4">
        {lead.leadId ? (
          <button type="button" onClick={onOpen} className={quietButton}>On your list, open it</button>
        ) : (
          <button type="button" disabled={busy} onClick={onSave} className={primaryButton}>Save lead</button>
        )}
      </div>
    </li>
  );
}

function Finder() {
  const router = useRouter();
  const id = useSearchParams().get('search');
  const [searches, setSearches] = useState<SearchRow[]>([]);
  const [search, setSearch] = useState<LeadSearch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [openLead, setOpenLead] = useState<string | null>(null);
  const [editing, setEditing] = useState<LeadRow | null>(null);
  const [now, setNow] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);
  usePageHeader({ title: 'Find leads', description: 'The AI searches the web for rentals that could use your help' });

  const loadList = useCallback(async () => {
    setNow(Date.now());
    setSearches(await leadsApi.searches().catch(() => []));
  }, []);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const next = await leadsApi.search(id);
      setSearch(next);
      setError(null);
      if (next.status !== 'running') void loadList();
    } catch (e) {
      setError(errorMessage(e, 'This search did not load.'));
    }
  }, [id, loadList]);
  useEffect(() => {
    const first = setTimeout(() => void (id ? load() : loadList()), 0);
    return () => clearTimeout(first);
  }, [id, load, loadList]);

  const shown = search && search.id === id ? search : null;
  const running = shown?.status === 'running';
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void load(), 2000);
    return () => clearInterval(timer);
  }, [running, load]);
  const turns = shown?.turns.length ?? 0;
  useEffect(() => {
    if (turns > 1) bottom.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [turns]);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setBusy(true);
    try {
      const next = await leadsApi.ask(id, question.trim());
      setText('');
      if (next.id === id) await load();
      else router.push(`/leads/find?search=${next.id}`);
    } catch (e) {
      toast.error(errorMessage(e, 'The search did not start. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  const save = async (refs: string[], research = false) => {
    if (!id) return;
    setBusy(true);
    try {
      const { ids } = await leadsApi.saveFound(id, refs);
      if (research) {
        await leadsApi.research(ids);
        router.push('/leads?sort=added');
      }
      toast.success(`${plural(ids.length, 'lead')} saved`, research ? { description: 'The AI is researching them now.' } : undefined);
      await load();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
      void load();
    } finally {
      setBusy(false);
    }
  };

  const last = shown?.turns.length ? shown.turns[shown.turns.length - 1] : null;
  const box = (
    <form
      className="flex items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void ask(text);
      }}
    >
      <textarea
        rows={2}
        value={text}
        maxLength={1000}
        aria-label="What are you looking for?"
        placeholder={shown ? 'Ask for more, narrow it down, or ask a question' : 'Who are you looking for, and where?'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!busy && !running) void ask(text);
          }
        }}
        className={cn(inputClass, 'resize-none')}
      />
      <button disabled={busy || running || !text.trim()} className={cn(primaryButton, 'shrink-0 gap-2')}>
        <Send className="h-4 w-4" aria-hidden="true" /> {shown ? 'Ask' : 'Search'}
      </button>
    </form>
  );

  return (
    <div className={cn(THEME, 'grid gap-8 text-[15px] leading-normal text-[var(--cc-ink)] xl:grid-cols-[minmax(0,1fr)_17rem]')}>
      <div className="max-w-4xl min-w-0">
        {!id ? (
          <div className="rounded-2xl bg-[var(--cc-card)] p-6">
            <h2 className="mb-1 text-xl font-bold">Who do you want to win?</h2>
            <p className="mb-4 max-w-prose">
              Describe them in your own words. The AI looks for public signs of trouble, such as low ratings, complaints or an old website, and shows where it found them.
            </p>
            {box}
            <ul className="mt-5 space-y-2">
              {EXAMPLES.map((example) => (
                <li key={example}>
                  <button type="button" disabled={busy} onClick={() => void ask(example)} className="text-left underline underline-offset-4 hover:no-underline">{example}</button>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-[var(--cc-mute)]">
              Airbnb and Vrbo do not show occupancy or income to outsiders, so the AI judges by what is public.
            </p>
          </div>
        ) : null}
        {error ? <p role="alert" className="rounded-2xl bg-[var(--cc-rose)] px-5 py-4">{error}</p> : null}
        {id && !shown && !error ? <Empty>Loading the search…</Empty> : null}

        {shown ? (
          <div className="space-y-6">
            {shown.turns.map((t, i) => {
              if (t.role === 'user')
                return (
                  <div key={i} ref={i === shown.turns.length - (last?.role === 'user' ? 1 : 2) ? bottom : undefined} className="flex scroll-mt-20 justify-end">
                    <p className="max-w-[85%] rounded-2xl bg-[var(--cc-deep)] px-4 py-2.5 break-words whitespace-pre-wrap text-white">{t.text}</p>
                  </div>
                );
              const fresh = t.leads.filter((l) => !l.leadId);
              return (
                <div key={i} className="space-y-4">
                  <p className="max-w-prose">{t.text}</p>
                  {fresh.length > 1 ? (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => void save(fresh.map((l) => l.ref), true)} className={primaryButton}>Save and research all {fresh.length}</button>
                      <button type="button" disabled={busy} onClick={() => void save(fresh.map((l) => l.ref))} className={quietButton}>Only save them</button>
                    </div>
                  ) : null}
                  <ul className="space-y-4">
                    {t.leads.map((l) => (
                      <Find key={l.ref} lead={l} busy={busy} onSave={() => void save([l.ref])} onOpen={() => setOpenLead(l.leadId)} />
                    ))}
                  </ul>
                  {t.dropped ? <p className="text-sm text-[var(--cc-mute)]">{plural(t.dropped, 'find')} left out because no page backed it up.</p> : null}
                  {i === shown.turns.length - 1 && t.next.length ? (
                    <div>
                      <h3 className="mb-2 font-semibold">You could ask next</h3>
                      <ul className="space-y-2">
                        {t.next.map((n) => (
                          <li key={n}>
                            <button type="button" disabled={busy} onClick={() => void ask(n)} className="text-left underline underline-offset-4 hover:no-underline">{n}</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}
            {running ? <p role="status" className="rounded-xl bg-[var(--cc-sun)] px-4 py-3">Searching the web and reading pages. This usually takes half a minute, and you can leave this page meanwhile.</p> : null}
            {shown.status === 'failed' ? (
              <div role="alert" className="rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
                <p>{shown.error}</p>
                {last?.role === 'user' ? <button type="button" disabled={busy} onClick={() => void ask(last.text)} className={cn(quietButton, 'mt-3')}>Try again</button> : null}
              </div>
            ) : null}
            <div className="sticky bottom-0 bg-background py-4">{box}</div>
          </div>
        ) : null}
      </div>

      <aside aria-label="Earlier searches">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-bold">Earlier searches</h2>
          {id ? <button type="button" onClick={() => router.push('/leads/find')} className={textLink}>New search</button> : null}
        </div>
        {!searches.length ? <p className="mt-2 text-[var(--cc-mute)]">Your searches stay here.</p> : null}
        <ul className="mt-2">
          {searches.map((s) => (
            <li key={s.id} className="group border-t border-[var(--cc-line)] py-2.5 first:border-t-0">
              <button type="button" aria-current={s.id === id} onClick={() => router.push(`/leads/find?search=${s.id}`)} className={cn('block w-full text-left break-words hover:underline', s.id === id && 'font-semibold')}>{s.title}</button>
              <span className="flex justify-between gap-3 text-sm text-[var(--cc-mute)]">
                {s.status === 'running' ? 'Searching…' : `${s.found} found, ${elapsed(s.updatedAt, now)} ago`}
                {s.status !== 'running' ? (
                  <button
                    type="button"
                    aria-label={`Delete the search ${s.title}`}
                    onClick={async () => {
                      try {
                        await leadsApi.removeSearch(s.id);
                        if (s.id === id) router.push('/leads/find');
                        else void loadList();
                      } catch (e) {
                        toast.error(errorMessage(e, 'It was not deleted. Try again.'));
                      }
                    }}
                    className="underline underline-offset-4 hover:text-[var(--cc-ink)]"
                  >
                    Delete
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </aside>
      {openLead && !editing ? <LeadDrawer key={openLead} id={openLead} onClose={() => setOpenLead(null)} onChanged={() => void load()} onEdit={setEditing} /> : null}
      {editing ? <LeadForm lead={editing} onClose={() => setEditing(null)} onSaved={() => void load()} /> : null}
    </div>
  );
}

export default function FindLeadsPage() {
  return (
    <Suspense>
      <Finder />
    </Suspense>
  );
}
