'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { recordsApi } from '@/lib/ops-api';
import { Input } from '@/components/ui/input';
import { ActionButton, Drawer, TextArea } from './ui';
import { titleCase } from './format';

export type FormField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'select' | 'boolean' | 'date' | 'datetime' | 'tags';
  options?: (string | { value: string; label: string })[];
  required?: boolean;
  placeholder?: string;
  /** Column span in the 2-column grid. */
  wide?: boolean;
};

function toInput(field: FormField, v: unknown): string {
  if (v == null) return '';
  if (field.type === 'date') return String(v).slice(0, 10);
  if (field.type === 'datetime') return new Date(String(v)).toISOString().slice(0, 16);
  if (field.type === 'tags') return Array.isArray(v) ? v.join(', ') : String(v);
  return String(v);
}

function fromInput(field: FormField, v: string): unknown {
  if (field.type === 'number') return v === '' ? null : Number(v);
  if (field.type === 'boolean') return v === 'true';
  if (field.type === 'date') return v ? new Date(`${v}T12:00:00`).toISOString() : null;
  if (field.type === 'datetime') return v ? new Date(v).toISOString() : null;
  if (field.type === 'tags') return v.split(',').map((t) => t.trim()).filter(Boolean);
  return v === '' ? null : v;
}

/** Create (record = {}) or edit any writable records resource. record = null closes it. */
export function RecordFormDrawer({ resource, record, fields, onClose, onSaved, title, extra, defaults, allowDelete = true }: {
  resource: string; record: Record<string, any> | null; fields: FormField[]; onClose: () => void; onSaved: (r: any) => void;
  title?: string; extra?: ReactNode; defaults?: Record<string, unknown>; allowDelete?: boolean;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const isNew = !record?.id;
  useEffect(() => {
    if (!record) return;
    const src = { ...(defaults ?? {}), ...record };
    setValues(Object.fromEntries(fields.map((f) => [f.key, f.type === 'boolean' ? String(src[f.key] ?? (isNew ? true : false)) : toInput(f, src[f.key])])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record]);
  if (!record) return null;

  const save = async () => {
    for (const f of fields) if (f.required && !values[f.key]) throw new Error(`${f.label} is required`);
    const body = Object.fromEntries(fields.map((f) => [f.key, fromInput(f, values[f.key] ?? '')]));
    const saved = isNew ? await recordsApi.create(resource, { ...(defaults ?? {}), ...body }) : await recordsApi.update(resource, record.id, body);
    onSaved(saved);
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={title ?? (isNew ? 'New' : 'Edit')}
      footer={<>
        {!isNew && allowDelete && (
          <ActionButton variant="ghost" className="mr-auto text-red-600" onClick={async () => {
            if (!confirm('Delete this record? This cannot be undone.')) return;
            await recordsApi.remove(resource, record.id);
            toast.success('Deleted');
            onSaved(null);
          }}><Trash2 /> Delete</ActionButton>
        )}
        <ActionButton variant="ghost" onClick={onClose}>Cancel</ActionButton>
        <ActionButton variant="default" onClick={save}>{isNew ? 'Create' : 'Save changes'}</ActionButton>
      </>}
    >
      {extra}
      <div className="grid grid-cols-2 gap-4">
        {fields.map((f) => {
          const v = values[f.key] ?? '';
          const set = (x: string) => setValues((p) => ({ ...p, [f.key]: x }));
          const id = `f-${f.key}`;
          return (
            <div key={f.key} className={f.wide || f.type === 'textarea' ? 'col-span-2' : undefined}>
              <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600 dark:text-muted-foreground">{f.label}{f.required && ' *'}</label>
              {f.type === 'textarea' ? (
                <TextArea id={id} rows={4} value={v} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
              ) : f.type === 'select' ? (
                <select id={id} value={v} onChange={(e) => set(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm">
                  <option value="">—</option>
                  {(f.options ?? []).map((o) => typeof o === 'string' ? <option key={o} value={o}>{titleCase(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'boolean' ? (
                <label className="flex h-9 items-center gap-2 text-sm"><input id={id} type="checkbox" checked={v === 'true'} onChange={(e) => set(String(e.target.checked))} /> Yes</label>
              ) : (
                <Input id={id} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : 'text'} step={f.type === 'number' ? 'any' : undefined} value={v} placeholder={f.placeholder ?? (f.type === 'tags' ? 'comma, separated' : undefined)} onChange={(e) => set(e.target.value)} />
              )}
            </div>
          );
        })}
      </div>
    </Drawer>
  );
}
