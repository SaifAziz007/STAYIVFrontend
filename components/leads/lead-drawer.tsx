'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { elapsed, Empty, formatDay, plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { Fit, Signs, Source, textLink } from '@/components/leads/bits';
import { Contacts } from '@/components/leads/contacts';
import { EmailBox } from '@/components/leads/email-box';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { LEAD_STATUSES, kindLabel, leadsApi, type Lead, type Level, type Research } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

const TABS = ['Research', 'Contacts', 'Emails', 'Follow-up'] as const;
type Tab = (typeof TABS)[number];
const SURE: Record<Level, string> = { high: 'Sure', medium: 'Fairly sure', low: 'Not very sure' };
const SEVERITY: Record<Level, string> = { high: 'Serious', medium: 'Worth fixing', low: 'Small' };

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 font-bold">{title}</h3>
      {children}
    </section>
  );
}

function ResearchView({ r }: { r: Research }) {
  const list = 'space-y-3';
  return (
    <div className="space-y-6">
      <p>{r.summary}</p>
      <p className="rounded-xl bg-[var(--cc-sky)] px-4 py-3">
        <strong>Fit {r.score} of 100.</strong> {r.scoreReason}
      </p>
      {r.opportunities.length ? (
        <Part title="What you could improve for them">
          <ul className={list}>
            {r.opportunities.map((o, i) => (
              <li key={i}>
                <span className="font-semibold">{o.text}</span>
                <span className="block text-[var(--cc-mute)]">{o.evidence} <Source url={o.sourceUrl} /></span>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
      {r.facts.length ? (
        <Part title="Confirmed facts">
          <ul className={list}>
            {r.facts.map((f, i) => (
              <li key={i}>
                {f.text}
                <span className="block text-sm text-[var(--cc-mute)]">{SURE[f.confidence]}, from <Source url={f.sourceUrl} /></span>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
      <Part title="Number of rentals">
        <p>
          {r.portfolio.size ? `${r.portfolio.size}, ${r.portfolio.verified ? 'confirmed' : 'not confirmed'}` : 'Not found'}{' '}
          <Source url={r.portfolio.sourceUrl} />
        </p>
      </Part>
      {r.website.length ? (
        <Part title="Their website">
          <ul className={list}>
            {r.website.map((w, i) => (
              <li key={i}>
                {w.finding} <span className="text-sm text-[var(--cc-mute)]">({SEVERITY[w.severity]})</span>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
      {r.inferences.length ? (
        <Part title="What the AI concludes, not confirmed">
          <ul className={list}>
            {r.inferences.map((f, i) => (
              <li key={i}>
                {f.text}
                <span className="block text-sm text-[var(--cc-mute)]">Because: {f.basis}</span>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
      {r.unknowns.length ? (
        <Part title="What it could not find out">
          <ul className="list-disc space-y-1 pl-5">
            {r.unknowns.map((u, i) => <li key={i}>{u}</li>)}
          </ul>
        </Part>
      ) : null}
    </div>
  );
}

export function LeadDrawer({ id, onClose, onChanged, onEdit }: { id: string; onClose: () => void; onChanged: () => void; onEdit: (lead: Lead) => void }) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('Research');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [now, setNow] = useState(0);
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  });

  const load = useCallback(async () => {
    try {
      setLead(await leadsApi.one(id));
      setNow(Date.now());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'This lead did not load.'));
    }
  }, [id]);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  const working = lead?.researchState === 'waiting' || lead?.researchState === 'running';
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void load(), 2500);
    return () => {
      clearInterval(timer);
      changed.current();
    };
  }, [working, load]);

  const run = async (work: () => Promise<Lead | void>, done?: string) => {
    setBusy(true);
    try {
      const next = await work();
      if (next) setLead(next);
      if (done) toast.success(done);
      changed.current();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  const research = () =>
    run(async () => {
      await leadsApi.research([id]);
      return leadsApi.one(id);
    });
  const reached = () =>
    run(async () => {
      const next = await leadsApi.reached(id);
      toast.success(next.followUpOn ? `Noted. Follow up on ${formatDay(next.followUpOn)}` : 'Noted');
      return next;
    });

  const title = lead?.company ?? lead?.name ?? 'Lead';
  const first = lead && !lead.contactLog.length && !lead.lastContactedAt;
  const reachedButton = lead ? (
    <button type="button" disabled={busy || lead.blocked} onClick={() => void reached()} className={primaryButton}>
      {first ? 'Mark as reached out' : 'Mark as followed up'}
    </button>
  ) : null;

  return (
    <WorkDrawer
      title={title}
      width="max-w-2xl"
      subtitle={lead ? [kindLabel(lead.kind), lead.company && lead.name !== lead.company ? lead.name : '', [lead.city, lead.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ') : undefined}
      onClose={onClose}
      footer={
        lead ? (
          <>
            <button type="button" onClick={() => onEdit(lead)} className={cn(quietButton, 'mr-auto')}>Change details</button>
            {reachedButton}
          </>
        ) : undefined
      }
    >
      {error ? <p role="alert" className="text-[var(--cc-hot)]">{error}</p> : null}
      {!lead && !error ? <Empty>Loading the lead…</Empty> : null}
      {lead ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Fit score={lead.score} />
            <label className="flex items-center gap-2">
              <span className="text-[var(--cc-mute)]">Stage</span>
              <select
                value={lead.status}
                disabled={busy}
                onChange={(e) => void run(() => leadsApi.update(id, { status: e.target.value }))}
                className="h-9 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-3 font-semibold"
              >
                {LEAD_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            {lead.followUpOn ? <span>Follow up on <strong>{formatDay(lead.followUpOn)}</strong></span> : null}
          </div>
          {lead.blocked ? (
            <p className="rounded-xl bg-[var(--cc-rose)] px-4 py-3 font-semibold">This lead asked not to be contacted.</p>
          ) : null}
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <Source url={lead.website} />
            <Source url={lead.listingUrl} />
            {lead.email ? <a href={`mailto:${encodeURIComponent(lead.email)}`} className="underline underline-offset-4">{lead.email}</a> : null}
            {lead.phone ? <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4">{lead.phone}</a> : null}
            {lead.listings ? <span>{plural(lead.listings, 'rental')}</span> : null}
            {lead.rating ? <span>Rated {lead.rating}</span> : null}
          </p>

          <div role="tablist" aria-label="Lead" className="flex gap-6 border-b border-[var(--cc-line)]">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn('-mb-px border-b-2 py-2.5', tab === t ? 'border-[var(--cc-teal)] font-semibold' : 'border-transparent text-[var(--cc-mute)] hover:text-[var(--cc-ink)]')}
              >
                {t}
                {t === 'Contacts' && lead.contacts.length ? ` ${lead.contacts.length}` : ''}
              </button>
            ))}
          </div>

          {tab === 'Research' ? (
            <div className="space-y-6">
              {lead.signs.length ? (
                <Part title="Signs that they struggle"><Signs signs={lead.signs} /></Part>
              ) : null}
              {lead.notes ? <Part title="Notes"><p className="whitespace-pre-wrap">{lead.notes}</p></Part> : null}
              {working ? (
                <p role="status" className="rounded-xl bg-[var(--cc-sun)] px-4 py-3">
                  Reading the web about {title}. This usually takes under a minute, and you can close this meanwhile.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button type="button" disabled={busy} onClick={() => void research()} className={cn(lead.research ? quietButton : primaryButton, 'gap-2')}>
                    <Search className="h-4 w-4" aria-hidden="true" /> {lead.research ? 'Research again' : 'Research this lead'}
                  </button>
                  {lead.researchedAt && now ? <span className="text-sm text-[var(--cc-mute)]">Last done {elapsed(lead.researchedAt, now)} ago</span> : null}
                  {lead.researchState === 'failed' ? <span role="alert" className="text-[var(--cc-hot)]">{lead.researchError}</span> : null}
                </div>
              )}
              {lead.research ? <ResearchView r={lead.research} /> : null}
            </div>
          ) : null}

          {tab === 'Contacts' ? <Contacts lead={lead} onLead={setLead} /> : null}

          {tab === 'Emails' ? (
            lead.blocked ? (
              <p>No emails are written for people who asked not to be contacted.</p>
            ) : (
              <div className="space-y-8">
                <Part title="First email"><EmailBox lead={lead} kind="first" onChanged={load} /></Part>
                {!first || lead.outreach.followUp ? (
                  <Part title="Follow-up email"><EmailBox lead={lead} kind="followUp" onChanged={load} /></Part>
                ) : null}
              </div>
            )
          ) : null}

          {tab === 'Follow-up' ? (
            <div className="space-y-6">
              <Labelled id="lead-follow" label="Next follow-up" hint="Three days after you reach out, and a week after each follow-up. Change it as you like.">
                <div className="flex gap-2">
                  <input
                    id="lead-follow"
                    type="date"
                    value={lead.followUpOn ?? ''}
                    disabled={busy}
                    onChange={(e) => void run(() => leadsApi.update(id, { followUpOn: e.target.value || null }))}
                    className={cn(inputClass, 'max-w-52 dark:[color-scheme:dark]')}
                  />
                  {lead.followUpOn ? (
                    <button type="button" disabled={busy} onClick={() => void run(() => leadsApi.update(id, { followUpOn: null }), 'No follow-up planned')} className={quietButton}>No follow-up</button>
                  ) : null}
                </div>
              </Labelled>
              <Part title="History">
                {!lead.contactLog.length ? (
                  <p className="text-[var(--cc-mute)]">{lead.lastContactedAt ? `Last contact ${formatDay(lead.lastContactedAt.slice(0, 10))}` : 'Nobody has contacted them yet.'}</p>
                ) : (
                  <ul className="space-y-2">
                    {[...lead.contactLog].reverse().map((c, i) => (
                      <li key={i}>
                        {c.kind === 'first' ? 'Reached out' : 'Followed up'} on {new Date(c.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} by {c.by}
                      </li>
                    ))}
                  </ul>
                )}
              </Part>
              <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--cc-line)] pt-4">
                {!lead.blocked ? (
                  <button type="button" disabled={busy} onClick={() => void run(() => leadsApi.neverContact(id), 'They will not be contacted again')} className={textLink}>They asked us to stop</button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!sure) return setSure(true);
                    void run(async () => {
                      await leadsApi.remove(id);
                      onClose();
                    }, 'The lead is deleted');
                  }}
                  className={textLink}
                >
                  {sure ? 'Yes, delete it for good' : 'Delete this lead'}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </WorkDrawer>
  );
}
