'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Empty, Face, primaryButton, quietButton } from '@/components/dashboard/ui';
import { Source, textLink } from '@/components/leads/bits';
import { inputClass, Labelled } from '@/components/teamwork/shared';
import { leadsApi, type ContactInput, type Lead, type LeadContact } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

const FIELDS = [
  ['name', 'Name'],
  ['title', 'Role'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['linkedin', 'LinkedIn page'],
] as const;

export function Contacts({ lead, onLead }: { lead: Lead; onLead: (lead: Lead) => void }) {
  const [editing, setEditing] = useState<LeadContact | 'new' | null>(null);
  const [form, setForm] = useState<ContactInput>({ name: '', title: '', email: '', phone: '', linkedin: '' });
  const [busy, setBusy] = useState(false);
  const start = (contact: LeadContact | 'new') => {
    const from = contact === 'new' ? null : contact;
    setForm({
      name: from?.name ?? '', title: from?.title ?? '', email: from?.email ?? '', phone: from?.phone ?? '', linkedin: from?.linkedin ?? '',
    });
    setEditing(contact);
  };
  const run = async (work: Promise<Lead>, done: string) => {
    setBusy(true);
    try {
      onLead(await work);
      toast.success(done);
      setEditing(null);
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      {!lead.contacts.length && !editing ? <Empty>No contacts yet. Research looks for the people who decide.</Empty> : null}
      <ul className="space-y-5">
        {lead.contacts.map((c) => (
          <li key={c.id} className="flex gap-3">
            <Face name={c.name} />
            <div className="min-w-0 flex-1">
              <strong>{c.name ?? 'General contact'}</strong>
              {c.title ? <span className="text-[var(--cc-mute)]">, {c.title}</span> : null}
              {c.email ? (
                <p className="break-words">
                  <a href={`mailto:${encodeURIComponent(c.email)}`} className="underline underline-offset-4">{c.email}</a>
                  {c.suppressed ? <span className="ml-2 font-semibold text-[var(--cc-hot)]">Do not contact</span> : null}
                </p>
              ) : null}
              {c.phone ? <p><a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4">{c.phone}</a></p> : null}
              <p className="flex flex-wrap gap-x-4">
                <Source url={c.linkedin} />
                {c.sourceUrl ? <span className="text-sm text-[var(--cc-mute)]">Found on <Source url={c.sourceUrl} /></span> : null}
              </p>
            </div>
            <span className="flex shrink-0 items-start gap-4">
              <button type="button" aria-label={`Change ${c.name ?? c.email ?? 'contact'}`} onClick={() => start(c)} className={textLink}>Change</button>
              <button type="button" aria-label={`Delete ${c.name ?? c.email ?? 'contact'}`} disabled={busy} onClick={() => void run(leadsApi.removeContact(lead.id, c.id), 'The contact is deleted')} className={textLink}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      {editing ? (
        <form
          className="mt-5 space-y-3 rounded-2xl border border-[var(--cc-line)] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              leadsApi.saveContact(lead.id, form, editing === 'new' ? undefined : editing.id),
              editing === 'new' ? 'The contact is added' : 'The contact is changed',
            );
          }}
        >
          {FIELDS.map(([key, label]) => (
            <Labelled key={key} id={`contact-${key}`} label={label}>
              <input id={`contact-${key}`} value={form[key]} maxLength={120} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
            </Labelled>
          ))}
          <div className="flex gap-2">
            <button disabled={busy || !(form.name.trim() || form.email.trim() || form.phone.trim())} className={primaryButton}>Save contact</button>
            <button type="button" onClick={() => setEditing(null)} className={quietButton}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => start('new')} className={cn(quietButton, 'mt-5')}>Add a contact</button>
      )}
    </div>
  );
}
