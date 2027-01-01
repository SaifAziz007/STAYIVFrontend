'use client';

import { useState } from 'react';
import { Copy, Mail, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled } from '@/components/teamwork/shared';
import { leadsApi, type DraftKind, type Lead } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

/** Write, change and copy one email. StayIV never sends it. */
export function EmailBox({ lead, kind, onChanged }: { lead: Lead; kind: DraftKind; onChanged: () => Promise<void> }) {
  const saved = lead.outreach[kind];
  const [subject, setSubject] = useState(saved?.subject ?? '');
  const [body, setBody] = useState(saved?.body ?? '');
  const [used, setUsed] = useState(saved?.used ?? []);
  const [wishes, setWishes] = useState('');
  const [busy, setBusy] = useState(false);
  const id = `email-${kind}`;
  const to = lead.contacts.find((c) => c.email && !c.suppressed)?.email ?? (lead.suppressed ? null : lead.email);

  const write = async () => {
    setBusy(true);
    try {
      const draft = await leadsApi.draft(lead.id, kind, wishes.trim());
      setSubject(draft.subject);
      setBody(draft.body);
      setUsed(draft.used);
      setWishes('');
      await onChanged();
    } catch (e) {
      toast.error(errorMessage(e, 'The email was not written. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  const keep = async () => {
    if (subject === saved?.subject && body === saved?.body) return;
    try {
      await leadsApi.saveDraft(lead.id, kind, subject, body);
      await onChanged();
    } catch (e) {
      toast.error(errorMessage(e, 'Your changes to the email were not saved.'));
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      toast.success('The email is copied');
    } catch {
      toast.error('Your browser did not allow copying. Select the text and copy it.');
    }
  };

  if (!body && !busy)
    return (
      <div>
        <p>
          {kind === 'first'
            ? lead.research
              ? 'The AI writes it from the confirmed facts in the research.'
              : 'Research this lead first for a personal email. Without it the email stays general.'
            : 'A short second email that refers to the first one.'}
        </p>
        <button type="button" onClick={() => void write()} className={cn(primaryButton, 'mt-3 gap-2')}>
          <Sparkles className="h-4 w-4" aria-hidden="true" /> {kind === 'first' ? 'Write the email' : 'Write the follow-up'}
        </button>
      </div>
    );
  return (
    <div className="space-y-4">
      <Labelled id={`${id}-subject`} label="Subject">
        <input id={`${id}-subject`} value={subject} maxLength={300} disabled={busy} onChange={(e) => setSubject(e.target.value)} onBlur={() => void keep()} className={inputClass} />
      </Labelled>
      <Labelled id={`${id}-body`} label="Email">
        <textarea id={`${id}-body`} rows={12} value={busy && !body ? 'Writing…' : body} maxLength={6000} disabled={busy} onChange={(e) => setBody(e.target.value)} onBlur={() => void keep()} className={inputClass} />
      </Labelled>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void copy()} className={cn(primaryButton, 'gap-2')}>
          <Copy className="h-4 w-4" aria-hidden="true" /> Copy
        </button>
        {to ? (
          <a href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className={cn(quietButton, 'gap-2')}>
            <Mail className="h-4 w-4" aria-hidden="true" /> Open in my email
          </a>
        ) : null}
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void write();
        }}
      >
        <div className="flex-1">
          <Labelled id={`${id}-wishes`} label="Ask the AI to change it">
            <input id={`${id}-wishes`} value={wishes} maxLength={1000} disabled={busy} onChange={(e) => setWishes(e.target.value)} placeholder="Shorter, and mention 24/7 guest messaging" className={inputClass} />
          </Labelled>
        </div>
        <button disabled={busy || !wishes.trim()} className={quietButton}>{busy ? 'Writing…' : 'Rewrite'}</button>
      </form>
      {used.length ? <p className="text-sm text-[var(--cc-mute)]">Based on: {used.join('; ')}</p> : null}
      <p className="text-sm text-[var(--cc-mute)]">
        StayIV does not send it. Before you do, replace [Your company] and add your postal address, which US law asks for in sales emails.
      </p>
    </div>
  );
}
