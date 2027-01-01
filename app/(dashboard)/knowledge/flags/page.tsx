'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { elapsed, Empty, plural, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { FlagButtons } from '@/components/inbox/rule-alerts';
import { usePageHeader } from '@/components/layout/page-header-context';
import { authApi } from '@/lib/auth';
import { chatLink } from '@/lib/inbox-api';
import { errorMessage } from '@/lib/ops-api';
import { rulesApi, type RuleFlag } from '@/lib/rules-api';
import { cn } from '@/lib/utils';

export default function FlagsPage() {
  const [flags, setFlags] = useState<RuleFlag[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [admin, setAdmin] = useState(false);
  usePageHeader({ title: 'Flagged replies', description: 'Replies to guests that go against a team rule' });

  const load = useCallback(async () => {
    setAdmin(authApi.getUser()?.role === 'ADMIN');
    try {
      setFlags(await rulesApi.flags());
      setNow(Date.now());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'The list did not load.'));
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  const scan = async () => {
    setBusy(true);
    try {
      const { checked, failed, flagged, left } = await rulesApi.scan();
      const rest = left ? ` ${plural(left, 'chat')} left, press again to go on.` : '';
      if (failed) toast.error(`The AI did not answer for ${plural(failed, 'chat')}. Try again.`);
      if (checked || !failed)
        toast.success(
          checked
            ? `${plural(checked, 'chat')} checked, ${flagged ? plural(flagged, 'new flag') : 'nothing wrong found'}.${rest}`
            : 'Every recent chat was already checked.',
        );
      await load();
    } catch (e) {
      toast.error(errorMessage(e, 'The check did not finish. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const shown = flags?.filter((f) => (f.status === 'open') !== closed);

  return (
    <div className={cn(THEME, 'max-w-5xl text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <p className="max-w-prose">
        The AI checks a reply before it is sent from StayIV. Replies sent from somewhere else are checked when someone opens the chat.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {admin ? (
          <button type="button" disabled={busy} onClick={() => void scan()} className={primaryButton}>
            {busy ? 'Checking, this can take a minute…' : 'Check chats from the last two days'}
          </button>
        ) : null}
        <button type="button" onClick={() => setClosed((c) => !c)} className={quietButton}>
          {closed ? 'Show open ones' : 'Show closed ones'}
        </button>
      </div>
      {error ? <p role="alert" className="mt-5 text-[var(--cc-hot)]">{error}</p> : null}
      {!flags && !error ? <Empty>Loading…</Empty> : null}
      {shown?.length === 0 ? <Empty>{closed ? 'Nothing closed yet.' : 'No open flags.'}</Empty> : null}
      <ul className="mt-5 space-y-3">
        {shown?.map((f) => (
          <li key={f.id} className="rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)] px-6 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold">{f.ruleTitle}</h2>
              <span className="text-sm text-[var(--cc-mute)]">{elapsed(f.sentAt, now)} ago</span>
            </div>
            <p className="text-[var(--cc-mute)]">{[f.guestName, f.propertyName].filter(Boolean).join(', ')}</p>
            <blockquote className="mt-3 max-w-prose rounded-xl bg-[var(--cc-sky)] px-4 py-2.5">{f.excerpt}</blockquote>
            <p className="mt-2 max-w-prose">{f.reason}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href={chatLink(f.conversationId, f.conversationType)} className="py-1 font-semibold underline underline-offset-4">Open the chat</Link>
              {closed ? (
                <span className="text-[var(--cc-mute)]">{f.status === 'resolved' ? 'Fixed' : 'Not a problem'}</span>
              ) : (
                <FlagButtons flag={f} onChanged={() => void load()} />
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
