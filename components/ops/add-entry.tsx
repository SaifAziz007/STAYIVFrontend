'use client';

import { useEffect, useId, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatDay, primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { Button } from '@/components/ui/button';
import { manualApi, type ManualBooking, type ManualChoices, type ManualKind } from '@/lib/manual-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';
import { useDebounced } from './ui';

type FieldType = 'text' | 'long' | 'money' | 'stars' | 'day' | 'time' | 'choice' | 'photos' | 'file' | 'cleaner';
type Field = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  options?: [string, string][];
  /** Filled in when the form opens. */
  start?: () => string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const tomorrowAt = (hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${localDay(d)}T${pad(hour)}:00`;
};

const NOTES: Field = { key: 'notes', label: 'Notes', type: 'long' };
const PHOTOS: Field = { key: 'photos', label: 'Photos', type: 'photos' };

const FORMS: Record<ManualKind, { button: string; title: string; done: string; homeRequired?: boolean; guestRequired?: boolean; fields: Field[] }> = {
  claim: {
    button: 'Add claim',
    title: 'Add a claim',
    done: 'Claim added',
    fields: [
      { key: 'text', label: 'What is the claim for?', type: 'long', required: true },
      { key: 'amount', label: 'Amount', type: 'money' },
      {
        key: 'fileAgainst',
        label: 'File it with',
        type: 'choice',
        options: [
          ['airbnb_aircover', 'Airbnb AirCover'],
          ['vrbo', 'Vrbo damage protection'],
          ['booking', 'Booking.com'],
          ['guest', 'The guest directly'],
          ['insurance', 'Insurance'],
        ],
      },
      NOTES,
      PHOTOS,
    ],
  },
  review: {
    button: 'Add review',
    title: 'Add a review',
    done: 'Review added',
    homeRequired: true,
    guestRequired: true,
    fields: [
      { key: 'rating', label: 'Stars', type: 'stars', required: true },
      { key: 'day', label: 'Date of the review', type: 'day', required: true, start: localDay },
      { key: 'text', label: 'Public review', type: 'long' },
      { key: 'notes', label: 'Private feedback', type: 'long' },
    ],
  },
  removal: {
    button: 'Add removal request',
    title: 'Add a review to remove',
    done: 'Removal request added',
    fields: [
      { key: 'text', label: 'The review', type: 'long', required: true },
      { key: 'rating', label: 'Stars', type: 'stars' },
      { key: 'policy', label: 'Why it should be removed', type: 'text', hint: 'For example: the guest never stayed, or asked for money for a good review.' },
      NOTES,
    ],
  },
  lost: {
    button: 'Add item',
    title: 'Add a lost or found item',
    done: 'Item added',
    fields: [
      { key: 'itemName', label: 'Item', type: 'text', required: true },
      { key: 'location', label: 'Where it was left or found', type: 'text' },
      { key: 'text', label: 'Description', type: 'long' },
      PHOTOS,
    ],
  },
  payment: {
    button: 'Add payment',
    title: 'Add a payment',
    done: 'Payment added',
    fields: [
      {
        key: 'paymentType',
        label: 'Kind',
        type: 'choice',
        required: true,
        options: [
          ['deposit', 'Deposit'],
          ['refund', 'Refund'],
          ['pet_fee', 'Pet fee'],
          ['damage', 'Damage'],
          ['extra_guest', 'Extra guest'],
          ['addon', 'Extra service'],
        ],
      },
      { key: 'amount', label: 'Amount', type: 'money', required: true },
      { key: 'text', label: 'What is it for?', type: 'text', required: true },
      { key: 'day', label: 'Due date', type: 'day' },
    ],
  },
  turnover: {
    button: 'Add cleaning',
    title: 'Add a cleaning',
    done: 'Cleaning added',
    homeRequired: true,
    fields: [
      { key: 'startsAt', label: 'Starts', type: 'time', required: true, start: () => tomorrowAt(11) },
      { key: 'dueAt', label: 'Ready by', type: 'time', start: () => tomorrowAt(16) },
      {
        key: 'cleaningType',
        label: 'Kind',
        type: 'choice',
        required: true,
        options: [
          ['turnover', 'Turnover'],
          ['deep_clean', 'Deep clean'],
          ['mid_stay', 'During a stay'],
          ['inspection', 'Inspection'],
        ],
        start: () => 'turnover',
      },
      { key: 'cleanerId', label: 'Cleaner', type: 'cleaner' },
      { key: 'amount', label: 'Pay', type: 'money' },
      NOTES,
    ],
  },
  cleaning: {
    button: 'Add finished cleaning',
    title: 'Add a finished cleaning',
    done: 'Cleaning added',
    homeRequired: true,
    fields: [{ key: 'day', label: 'Day', type: 'day', required: true, start: localDay }, NOTES],
  },
  file: {
    button: 'Add file',
    title: 'Add a file',
    done: 'File added',
    fields: [{ key: 'file', label: 'File', type: 'file', required: true, hint: 'Up to 10 MB.' }],
  },
};

const PLATFORMS: [string, string][] = [
  ['airbnb', 'Airbnb'],
  ['booking', 'Booking.com'],
  ['vrbo', 'Vrbo'],
  ['direct', 'Direct booking'],
  ['other', 'Other'],
];

const read = (file: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });

/** Phone photos are several MB each; 1600 px is plenty to see damage or an item. */
async function photo(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} is not a picture this browser can open.`);
  });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL('image/jpeg', 0.85);
  return { data: url.slice(url.indexOf(',') + 1), type: 'image/jpeg', name: file.name.slice(0, 200) };
}

const stayOf = (b: ManualBooking) => [b.checkIn, b.checkOut].flatMap((d) => (d ? [formatDay(d.slice(0, 10))] : [])).join(' to ');

/** "Add …" on top of a built-in tracker, with its form. */
export function AddButton({ kind, day, onAdded }: { kind: ManualKind; /** Fills in the day. */ day?: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus /> {FORMS[kind].button}
      </Button>
      {open ? (
        <AddEntry
          kind={kind}
          day={day}
          onClose={() => setOpen(false)}
          onAdded={() => {
            setOpen(false);
            onAdded();
          }}
        />
      ) : null}
    </>
  );
}

function AddEntry({ kind, day, onClose, onAdded }: { kind: ManualKind; day?: string; onClose: () => void; onAdded: () => void }) {
  const form = FORMS[kind];
  const uid = useId();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(form.fields.map((f) => [f.key, (f.key === 'day' && day) || f.start?.() || ''])));
  const [files, setFiles] = useState<File[]>([]);
  const [booking, setBooking] = useState<ManualBooking | null>(null);
  const [choices, setChoices] = useState<ManualChoices | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  useEffect(() => {
    manualApi
      .choices()
      .then(setChoices)
      .catch((e) => toast.error(errorMessage(e, 'The list of homes did not load.')));
  }, []);

  const save = async () => {
    const missing = [
      ...(!booking && form.guestRequired && !values.guestName?.trim() ? ['Guest'] : []),
      ...(!booking && form.homeRequired && !values.homeId ? ['Home'] : []),
      ...form.fields.filter((f) => f.required && !(f.type === 'file' ? files.length : values[f.key]?.trim())).map((f) => f.label),
    ];
    if (missing.length) {
      toast.error(`Fill in: ${missing.join(', ')}`);
      return;
    }
    setBusy(true);
    try {
      const entry: Record<string, unknown> = booking
        ? { bookingId: booking.id }
        : Object.fromEntries(['guestName', 'homeId', 'platform', 'checkIn', 'checkOut'].map((k) => [k, values[k] || undefined]));
      for (const f of form.fields) {
        const value = values[f.key];
        if (f.type === 'photos') entry.photos = files.length ? await Promise.all(files.map(photo)) : undefined;
        else if (f.type === 'file') {
          if (files[0].size > 10 * 1024 * 1024) throw new Error('The file is larger than 10 MB.');
          if (!files[0].size) throw new Error('The file is empty.');
          entry.fileName = files[0].name.slice(-200);
          entry.fileData = await read(files[0]);
        } else if (!value?.trim()) continue;
        else if (f.type === 'money' || f.type === 'stars') entry[f.key] = Number(value);
        else if (f.type === 'time') entry[f.key] = new Date(value).toISOString();
        else entry[f.key] = value;
      }
      await manualApi.add(kind, entry);
      // The tracker lists reviews below five stars.
      toast.success(kind === 'review' && values.rating === '5' ? 'Review added. Five-star reviews are under By property.' : form.done);
      onAdded();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved.'));
      setBusy(false);
    }
  };

  const control = (f: Field) => {
    const id = `${uid}-${f.key}`;
    const shared = { id, value: values[f.key] ?? '', className: inputClass, onChange: (e: { target: { value: string } }) => set(f.key, e.target.value) };
    switch (f.type) {
      case 'long':
        return <textarea {...shared} rows={3} maxLength={5000} />;
      case 'money':
        return <input {...shared} type="number" inputMode="decimal" min={0} step="0.01" placeholder="$" />;
      case 'day':
        return <input {...shared} type="date" />;
      case 'time':
        return <input {...shared} type="datetime-local" />;
      case 'stars':
        return <Pick {...shared} options={[5, 4, 3, 2, 1].map((n) => [String(n), n === 1 ? '1 star' : `${n} stars`])} />;
      case 'choice':
        return <Pick {...shared} options={f.options ?? []} />;
      case 'cleaner':
        return <Pick {...shared} empty="Nobody yet" options={(choices?.cleaners ?? []).map((c) => [c.id, c.name])} />;
      case 'photos':
      case 'file':
        return (
          <input
            id={id}
            type="file"
            accept={f.type === 'photos' ? 'image/*' : undefined}
            multiple={f.type === 'photos'}
            onChange={(e) => {
              const chosen = [...(e.target.files ?? [])];
              if (chosen.length > 10) toast.error('Up to 10 photos. The first 10 are kept.');
              setFiles(chosen.slice(0, 10));
            }}
            className={cn(inputClass, 'file:mr-3 file:rounded-full file:border-0 file:bg-[var(--cc-sky)] file:px-3 file:py-1 file:font-semibold')}
          />
        );
      default:
        return <input {...shared} maxLength={200} />;
    }
  };
  const half = (t: FieldType) => ['money', 'stars', 'day', 'time', 'choice', 'cleaner'].includes(t);

  return (
    <WorkDrawer
      title={form.title}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <button type="button" className={quietButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Add'}
          </button>
        </>
      }
    >
      <BookingPick value={booking} onChange={setBooking} />
      {booking ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id={`${uid}-guest`} label={form.guestRequired ? 'Guest' : 'Guest (optional)'}>
            <input id={`${uid}-guest`} value={values.guestName ?? ''} maxLength={120} onChange={(e) => set('guestName', e.target.value)} className={inputClass} />
          </Labelled>
          <Labelled id={`${uid}-home`} label={form.homeRequired ? 'Home' : 'Home (optional)'}>
            <Pick id={`${uid}-home`} className={inputClass} value={values.homeId ?? ''} onChange={(e) => set('homeId', e.target.value)} options={(choices?.homes ?? []).map((h) => [h.id, h.name])} />
          </Labelled>
          {kind === 'turnover' || kind === 'cleaning' ? null : (
            <Labelled id={`${uid}-platform`} label="Booked on">
              <Pick id={`${uid}-platform`} className={inputClass} value={values.platform ?? ''} onChange={(e) => set('platform', e.target.value)} options={PLATFORMS} />
            </Labelled>
          )}
          {['claim', 'removal', 'lost', 'payment', 'file'].includes(kind) ? (
            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
              <Labelled id={`${uid}-in`} label="Check-in">
                <input id={`${uid}-in`} type="date" value={values.checkIn ?? ''} onChange={(e) => set('checkIn', e.target.value)} className={inputClass} />
              </Labelled>
              <Labelled id={`${uid}-out`} label="Check-out">
                <input id={`${uid}-out`} type="date" value={values.checkOut ?? ''} onChange={(e) => set('checkOut', e.target.value)} className={inputClass} />
              </Labelled>
            </div>
          ) : null}
        </div>
      )}
      <hr className="border-[var(--cc-line)]" />
      <div className="grid gap-4 sm:grid-cols-2">
        {form.fields.map((f) => (
          <div key={f.key} className={half(f.type) ? '' : 'sm:col-span-2'}>
            <Labelled id={`${uid}-${f.key}`} label={f.required ? f.label : `${f.label} (optional)`} hint={f.hint}>
              {control(f)}
            </Labelled>
          </div>
        ))}
      </div>
    </WorkDrawer>
  );
}

function Pick({
  options,
  empty = 'Choose…',
  ...props
}: {
  id: string;
  value: string;
  className: string;
  onChange: (e: { target: { value: string } }) => void;
  options: [string, string][];
  empty?: string;
}) {
  return (
    <select {...props}>
      <option value="">{empty}</option>
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** Choosing the booking fills in the guest, home and dates. */
function BookingPick({ value, onChange }: { value: ManualBooking | null; onChange: (b: ManualBooking | null) => void }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ManualBooking[] | null>(null);
  const [failed, setFailed] = useState(false);
  const search = useDebounced(q, 250);

  useEffect(() => {
    if (!open) return;
    let current = true;
    manualApi
      .bookings(search)
      .then((found) => {
        if (!current) return;
        setRows(found);
        setFailed(false);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [search, open]);

  if (value)
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--cc-sky)] p-3">
        <div className="min-w-0">
          <div className="font-semibold">{value.guestName ?? 'Guest'}</div>
          <div className="text-sm text-[var(--cc-mute)]">{[value.propertyName, stayOf(value), value.code].filter(Boolean).join(' · ')}</div>
        </div>
        <button type="button" aria-label="Remove this booking" onClick={() => onChange(null)} className="rounded-full p-1.5 hover:bg-[var(--cc-card)]">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  return (
    <div onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Labelled id={id} label="Booking (optional)" hint="Pick it to fill in the guest, home and dates. No booking? Fill them in below.">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--cc-mute)]" aria-hidden="true" />
          <input
            id={id}
            value={q}
            maxLength={100}
            autoComplete="off"
            placeholder="Guest, home or booking code"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            className={cn(inputClass, 'pl-9')}
          />
        </div>
      </Labelled>
      {open ? (
        <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-[var(--cc-line)] bg-[var(--cc-card)] p-1">
          {failed ? <li className="px-3 py-2 text-[var(--cc-mute)]">The bookings did not load. Try again.</li> : null}
          {!failed && !rows ? <li className="px-3 py-2 text-[var(--cc-mute)]">Looking…</li> : null}
          {!failed && rows?.length === 0 ? <li className="px-3 py-2 text-[var(--cc-mute)]">No booking found.</li> : null}
          {(failed ? [] : (rows ?? [])).map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(b);
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-[var(--cc-sky)]"
              >
                <span className="font-semibold">{b.guestName ?? 'Guest'}</span>
                <span className="block text-sm text-[var(--cc-mute)]">{[b.propertyName, stayOf(b), b.code].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
