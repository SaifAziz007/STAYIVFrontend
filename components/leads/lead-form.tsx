'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { LEAD_KINDS, leadsApi, type LeadRow } from '@/lib/leads-api';
import { errorMessage } from '@/lib/ops-api';

const TEXTS = [
  ['company', 'Company', 140],
  ['name', 'Contact person or owner', 140],
  ['website', 'Website', 300],
  ['email', 'Email', 254],
  ['phone', 'Phone', 40],
  ['city', 'City', 80],
  ['state', 'State or country', 40],
] as const;

export function LeadForm({ lead, onClose, onSaved }: { lead: LeadRow | null; onClose: () => void; onSaved: (id: string) => void }) {
  const [form, setForm] = useState<Record<string, string>>(() => ({
    kind: lead?.kind ?? 'str_operator',
    listings: lead?.listings?.toString() ?? '',
    notes: lead?.notes ?? '',
    ...Object.fromEntries(TEXTS.map(([key]) => [key, lead?.[key] ?? ''])),
  }));
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const save = async () => {
    setBusy(true);
    const { listings, ...rest } = form;
    const input = { ...rest, propertiesCount: listings ? Math.round(Number(listings)) : null };
    try {
      const { id } = lead ? await leadsApi.update(lead.id, input) : await leadsApi.create(input);
      toast.success(lead ? 'The lead is changed' : 'The lead is added');
      onSaved(id);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
      setBusy(false);
    }
  };
  return (
    <WorkDrawer
      title={lead ? 'Change lead' : 'Add a lead'}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={quietButton}>Cancel</button>
          <button type="button" disabled={busy || !(form.company.trim() || form.name.trim())} onClick={() => void save()} className={primaryButton}>
            {busy ? 'Saving…' : 'Save lead'}
          </button>
        </>
      }
    >
      <Labelled id="lead-kind" label="What they are">
        <select id="lead-kind" value={form.kind} onChange={(e) => set('kind', e.target.value)} className={inputClass}>
          {LEAD_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </Labelled>
      {TEXTS.map(([key, label, max]) => (
        <Labelled key={key} id={`lead-${key}`} label={label}>
          <input id={`lead-${key}`} maxLength={max} value={form[key]} onChange={(e) => set(key, e.target.value)} className={inputClass} />
        </Labelled>
      ))}
      <Labelled id="lead-listings" label="Number of rentals">
        <input id="lead-listings" type="number" min={0} value={form.listings} onChange={(e) => set('listings', e.target.value)} className={inputClass} />
      </Labelled>
      <Labelled id="lead-notes" label="Notes">
        <textarea id="lead-notes" rows={4} maxLength={4000} value={form.notes} onChange={(e) => set('notes', e.target.value)} className={inputClass} />
      </Labelled>
    </WorkDrawer>
  );
}
