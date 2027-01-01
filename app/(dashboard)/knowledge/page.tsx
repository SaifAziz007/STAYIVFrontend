'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { elapsed, Empty, formatDay, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { RuleDrawer } from '@/components/knowledge/rule-drawer';
import { usePageHeader } from '@/components/layout/page-header-context';
import { authApi } from '@/lib/auth';
import { getMapHomes } from '@/lib/homes-api';
import { errorMessage } from '@/lib/ops-api';
import { RULE_TOPICS, rulesApi, topicLabel, type TeamRule } from '@/lib/rules-api';
import { cn } from '@/lib/utils';

function whenText(rule: TeamRule): string {
  const day = (date: string) =>
    formatDay(date, { month: 'short', day: 'numeric', ...(rule.yearly ? {} : { year: 'numeric' }) });
  if (rule.startsOn && rule.endsOn)
    return `${day(rule.startsOn)} to ${day(rule.endsOn)}${rule.yearly ? ', every year' : ''}`;
  if (rule.startsOn) return `From ${day(rule.startsOn)}`;
  if (rule.endsOn) return `Until ${day(rule.endsOn)}`;
  return 'All year';
}

export default function KnowledgePage() {
  const [rules, setRules] = useState<TeamRule[] | null>(null);
  const [homes, setHomes] = useState<{ value: string; label: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [search, setSearch] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [home, setHome] = useState<string[]>([]);
  const [editing, setEditing] = useState<TeamRule | 'new' | null>(null);
  const [admin, setAdmin] = useState(false);

  const load = useCallback(async () => {
    setAdmin(authApi.getUser()?.role === 'ADMIN');
    try {
      setRules(await rulesApi.list());
      setNow(Date.now());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'The rules did not load.'));
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    getMapHomes()
      .then((all) => setHomes(all.map((h) => ({ value: h.key, label: h.name }))))
      .catch(() => {
        // People without access to homes see how many a rule covers, not which.
      });
    return () => clearTimeout(first);
  }, [load]);

  const actions = useMemo(
    () =>
      admin ? (
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b4f5c] px-5 font-semibold text-white hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a rule
        </button>
      ) : null,
    [admin],
  );
  usePageHeader({ title: 'Team rules', description: 'These win over what the sheet of a single home says', actions });

  const names = new Map(homes.map((h) => [h.value, h.label]));
  const homesText = (keys: string[]) => {
    if (!keys.length) return 'Every home';
    const known = keys.flatMap((k) => names.get(k) ?? []);
    if (known.length !== keys.length || known.length > 4) return `${keys.length} homes`;
    return known.join(', ');
  };
  const words = search.toLowerCase();
  const shown = rules?.filter(
    (r) =>
      (!topics.length || topics.includes(r.topic)) &&
      (!home.length || !r.propertyKeys.length || r.propertyKeys.includes(home[0])) &&
      `${r.title} ${r.body}`.toLowerCase().includes(words),
  );

  return (
    <div className={cn(THEME, 'max-w-5xl text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Search the rules" className="w-64" />
        <Picker label="About" any="Everything" multiple choices={RULE_TOPICS} selected={topics} onChange={setTopics} />
        {homes.length ? <Picker label="Applies to" any="Any home" choices={homes} selected={home} onChange={setHome} /> : null}
      </div>

      {error ? (
        <div role="alert" className="mt-5 rounded-2xl bg-[var(--cc-rose)] px-5 py-4">
          <p>{error}</p>
          <button type="button" onClick={() => void load()} className={cn(quietButton, 'mt-3')}>Try again</button>
        </div>
      ) : null}
      {!rules && !error ? <Empty>Loading the rules…</Empty> : null}
      {rules?.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-[var(--cc-card)] p-6">
          <h2 className="text-lg font-bold">No rules yet</h2>
          <p className="mt-1 max-w-prose">
            Write down what holds for all your homes, such as when pets are welcome or who may promise a refund. The AI then checks every
            reply to a guest against it.
          </p>
          {admin ? (
            <button type="button" onClick={() => setEditing('new')} className={cn(primaryButton, 'mt-4')}>Add the first rule</button>
          ) : null}
        </div>
      ) : null}
      {rules?.length && !shown?.length ? <Empty>No rules match.</Empty> : null}

      <ul className="mt-5 space-y-3">
        {shown?.map((rule) => (
          <li key={rule.id} className={cn('rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)] px-6 py-5', !rule.active && 'opacity-70')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="min-w-0 flex-1 basis-72 text-lg font-bold leading-snug">{rule.title}</h2>
              {admin ? (
                <button type="button" aria-label={`Change ${rule.title}`} onClick={() => setEditing(rule)} className="py-0.5 font-semibold underline underline-offset-4">
                  Change
                </button>
              ) : null}
            </div>
            <p className="mt-1.5 max-w-prose whitespace-pre-wrap">{rule.body}</p>
            <ul className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {!rule.active ? <li className="rounded-full bg-[var(--cc-rose)] px-3 py-1 font-semibold">Not in use</li> : null}
              <li className="rounded-full bg-[var(--cc-sky)] px-3 py-1">{topicLabel(rule.topic)}</li>
              <li className="rounded-full bg-[var(--cc-sky)] px-3 py-1">{homesText(rule.propertyKeys)}</li>
              <li className={cn('rounded-full px-3 py-1', rule.startsOn || rule.endsOn ? 'bg-[var(--cc-sun)]' : 'bg-[var(--cc-sky)]')}>{whenText(rule)}</li>
              <li className="text-[var(--cc-mute)]">
                Changed {elapsed(rule.changedAt, now)} ago{rule.changedBy ? ` by ${rule.changedBy}` : ''}
              </li>
            </ul>
          </li>
        ))}
      </ul>

      {editing ? (
        <RuleDrawer rule={editing === 'new' ? null : editing} homes={homes} onClose={() => setEditing(null)} onSaved={() => void load()} />
      ) : null}
    </div>
  );
}
