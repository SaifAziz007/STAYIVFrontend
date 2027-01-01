'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Empty, primaryButton, THEME } from '@/components/dashboard/ui';
import { textLink } from '@/components/leads/bits';
import { inputClass, Labelled } from '@/components/teamwork/shared';
import { usePageHeader } from '@/components/layout/page-header-context';
import { leadsApi, type Suppressed } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

export default function DoNotContactPage() {
  const [rows, setRows] = useState<Suppressed[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  usePageHeader({ title: 'Do not contact', description: 'No emails are written for these addresses' });

  const load = useCallback(async () => {
    try {
      setRows(await leadsApi.suppressed());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'The list did not load.'));
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);
  const run = async (work: Promise<void>, done: string) => {
    setBusy(true);
    try {
      await work;
      toast.success(done);
      await load();
      return true;
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn(THEME, 'max-w-3xl text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <form
        className="grid items-start gap-3 rounded-2xl bg-[var(--cc-card)] p-6 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run(leadsApi.suppress(email, reason.trim()), 'Added to the list')) {
            setEmail('');
            setReason('');
          }
        }}
      >
        <Labelled id="stop-email" label="Email" hint="Write @company.com to block everyone there.">
          <input id="stop-email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Labelled>
        <Labelled id="stop-reason" label="Why (optional)">
          <input id="stop-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={inputClass} />
        </Labelled>
        <div><button disabled={busy || !email.trim()} className={primaryButton}>Add</button></div>
      </form>
      {error ? <p role="alert" className="mt-5 text-[var(--cc-hot)]">{error}</p> : null}
      {rows && !rows.length ? <Empty>Nobody is on the list. When someone asks you to stop, add them here or from their lead.</Empty> : null}
      <ul className="mt-5">
        {rows?.map((r) => (
          <li key={r.id} className="flex items-baseline justify-between gap-4 border-t border-[var(--cc-line)] py-3">
            <span className="min-w-0 break-words"><strong>{r.email}</strong>{r.reason ? <span className="text-[var(--cc-mute)]">, {r.reason}</span> : null}</span>
            <button type="button" disabled={busy} aria-label={`Remove ${r.email}`} onClick={() => void run(leadsApi.unsuppress(r.id), 'Removed from the list')} className={textLink}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
