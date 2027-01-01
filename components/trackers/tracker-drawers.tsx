'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { plural, primaryButton, quietButton } from '@/components/dashboard/ui';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { errorMessage } from '@/lib/ops-api';
import { trackersApi, type TrackerDetail, type TrackerSettings, type TrackerTab } from '@/lib/trackers-api';
import { cn } from '@/lib/utils';

const TEMPLATES = [
  { id: 'blank', name: 'Empty tracker', text: 'Task, assignee, status and due date. Change them as you like.', title: '' },
  { id: 'issues', name: 'Reported issues', text: 'Home, unit, priority, assignee, status, reported and due date.', title: 'Reported issues' },
  { id: 'renewals', name: 'Permits and renewals', text: 'What expires and when, with reminders 30, 14, 7 and 1 day before.', title: 'Permits and renewals' },
  { id: 'onboarding', name: 'New home setup', text: 'The steps to get a home ready for its first guest.', title: 'New home setup' },
  { id: 'purchases', name: 'Shopping and orders', text: 'What to buy, for which home, the price and the link.', title: 'Shopping and orders' },
];
const check = 'flex items-center gap-2.5';
const box = 'h-4 w-4 shrink-0 accent-[var(--cc-teal)]';

export function NewTracker({ onClose, onMade }: { onClose: () => void; onMade: (id: string) => void }) {
  const [name, setName] = useState('');
  const [named, setNamed] = useState(false);
  const [template, setTemplate] = useState('blank');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const make = async () => {
    if (!name.trim()) {
      toast.error('Give the tracker a name.');
      return;
    }
    if (template === 'file' && !file) {
      toast.error('Choose a file first.');
      return;
    }
    setBusy(true);
    try {
      if (template === 'file') {
        const made = await trackersApi.importFile(name.trim(), file!);
        toast.success(`Imported ${plural(made.rows, 'row')} and ${plural(made.columns, 'column')}`);
        onMade(made.id);
      } else onMade((await trackersApi.create(name.trim(), template)).id);
    } catch (e) {
      toast.error(errorMessage(e, 'The tracker was not made.'));
      setBusy(false);
    }
  };
  const card = (on: boolean) =>
    cn('flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3', on && 'bg-[var(--cc-sky)] shadow-[inset_0_0_0_2px_var(--cc-teal)]');
  const choose = (id: string, title: string) => {
    setTemplate(id);
    if (!named) setName(title);
  };

  return (
    <WorkDrawer
      title="New tracker"
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <button type="button" className={quietButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => void make()}>
            {busy ? 'One moment…' : template === 'file' ? 'Import' : 'Make tracker'}
          </button>
        </>
      }
    >
      <Labelled id="tracker-name" label="Name">
        <input
          id="tracker-name"
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNamed(!!e.target.value);
          }}
          onKeyDown={(e) => e.key === 'Enter' && !busy && void make()}
          className={inputClass}
        />
      </Labelled>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 font-semibold">Start with</legend>
        {TEMPLATES.map((t) => (
          <label key={t.id} className={card(template === t.id)}>
            <input type="radio" name="template" checked={template === t.id} onChange={() => choose(t.id, t.title)} className="mt-1 h-4 w-4 accent-[var(--cc-teal)]" />
            <span>
              <span className="block font-semibold">{t.name}</span>
              <span className="text-sm text-[var(--cc-mute)]">{t.text}</span>
            </span>
          </label>
        ))}
        <label className={card(template === 'file')}>
          <input type="radio" name="template" checked={template === 'file'} onChange={() => choose('file', file?.name.replace(/\.\w+$/, '') ?? '')} className="mt-1 h-4 w-4 accent-[var(--cc-teal)]" />
          <span>
            <span className="flex items-center gap-2 font-semibold">
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> A spreadsheet you have
            </span>
            <span className="text-sm text-[var(--cc-mute)]">
              Excel or CSV, also a list exported from Slack. The first row must hold the column names.
            </span>
          </span>
        </label>
        {template === 'file' ? (
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            aria-label="Spreadsheet"
            onChange={(e) => {
              const next = e.target.files?.[0] ?? null;
              setFile(next);
              if (next && !named) setName(next.name.replace(/\.\w+$/, '').slice(0, 80));
            }}
            className={inputClass}
          />
        ) : null}
      </fieldset>
    </WorkDrawer>
  );
}

const TIMEZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
const hourName = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;

export function TrackerSettingsDrawer({
  tracker,
  onClose,
  onSave,
  onDelete,
}: {
  tracker: TrackerDetail;
  onClose: () => void;
  onSave: (change: Partial<TrackerSettings>) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [form, setForm] = useState<TrackerSettings>(() => ({
    name: tracker.name,
    everyone: tracker.everyone,
    memberIds: tracker.memberIds,
    notifyAssigned: tracker.notifyAssigned,
    notifyDue: tracker.notifyDue,
    notifyComments: tracker.notifyComments,
    notifyStatus: tracker.notifyStatus,
    timezone: tracker.timezone,
    remindHour: tracker.remindHour,
  }));
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<TrackerSettings>) => setForm((f) => ({ ...f, ...patch }));
  const others = tracker.people.filter((p) => p.active && !p.admin && p.id !== tracker.createdById);
  const always = tracker.people.filter((p) => p.active && (p.admin || p.id === tracker.createdById));
  const zones = TIMEZONES.includes(form.timezone) ? TIMEZONES : [form.timezone, ...TIMEZONES];
  const tell: [keyof TrackerSettings, string][] = [
    ['notifyAssigned', 'Somebody gives them an item'],
    ['notifyDue', 'A due date comes near, passes or changes'],
    ['notifyComments', 'Somebody comments on their item'],
    ['notifyStatus', 'The status or another choice of their item changes'],
  ];
  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Give the tracker a name.');
      return;
    }
    setBusy(true);
    if (await onSave(form)) onClose();
    else setBusy(false);
  };
  return (
    <WorkDrawer
      title="Tracker settings"
      subtitle={tracker.name}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <button type="button" onClick={onDelete} className="mr-auto h-10 rounded-full px-3 font-semibold text-[var(--cc-hot)] hover:bg-[var(--cc-rose)]">
            Delete tracker
          </button>
          <button type="button" className={quietButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => void save()}>
            Save
          </button>
        </>
      }
    >
      <Labelled id="settings-name" label="Name">
        <input id="settings-name" maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} />
      </Labelled>

      <fieldset className="space-y-2.5">
        <legend className="mb-1.5 font-semibold">Who can open it</legend>
        <label className={check}>
          <input type="radio" name="share" checked={form.everyone} onChange={() => set({ everyone: true })} className={box} /> Everyone on the team who has Trackers
        </label>
        <label className={check}>
          <input type="radio" name="share" checked={!form.everyone} onChange={() => set({ everyone: false })} className={box} /> Only the people I choose
        </label>
        {!form.everyone ? (
          <div className="ml-7 space-y-2">
            <p className="text-sm text-[var(--cc-mute)]">{always.map((p) => p.name).join(', ')} can always open it.</p>
            {others.map((p) => (
              <label key={p.id} className={check}>
                <input
                  type="checkbox"
                  checked={form.memberIds.includes(p.id)}
                  onChange={(e) => set({ memberIds: e.target.checked ? [...form.memberIds, p.id] : form.memberIds.filter((m) => m !== p.id) })}
                  className={box}
                />
                {p.name}
                {p.job ? <span className="text-sm text-[var(--cc-mute)]">{p.job}</span> : null}
              </label>
            ))}
          </div>
        ) : null}
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="mb-1.5 font-semibold">Notify people when</legend>
        {tell.map(([key, text]) => (
          <label key={key} className={check}>
            <input type="checkbox" checked={!!form[key]} onChange={(e) => set({ [key]: e.target.checked })} className={box} /> {text}
          </label>
        ))}
        <p className="text-sm text-[var(--cc-mute)]">
          Notifications appear in the bell at the top of StayIV. Choose how many days before in the settings of the date column.
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled id="settings-hour" label="Send reminders from">
          <select id="settings-hour" value={form.remindHour} onChange={(e) => set({ remindHour: Number(e.target.value) })} className={inputClass}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {hourName(h)}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled id="settings-zone" label="Time zone">
          <select id="settings-zone" value={form.timezone} onChange={(e) => set({ timezone: e.target.value })} className={inputClass}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </Labelled>
      </div>
    </WorkDrawer>
  );
}

/** Order of the tabs. */
export function OrderTrackers({ tabs, onClose, onSave }: { tabs: TrackerTab[]; onClose: () => void; onSave: (ids: string[]) => void }) {
  const [list, setList] = useState(tabs);
  const swap = (i: number, by: number) => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setList(next);
  };
  return (
    <WorkDrawer
      title="Order of the trackers"
      subtitle="Everyone sees the tabs in this order"
      onClose={onClose}
      width="max-w-md"
      footer={
        <>
          <button type="button" className={quietButton} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              onSave(list.map((t) => t.id));
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <ul>
        {list.map((t, i) => (
          <li key={t.id} className="flex items-center gap-1 border-b border-[var(--cc-line)] py-2">
            <span className="min-w-0 flex-1 truncate">{t.name}</span>
            <button type="button" disabled={!i} onClick={() => swap(i, -1)} aria-label={`Move ${t.name} up`} className="p-2 disabled:opacity-30">
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" disabled={i === list.length - 1} onClick={() => swap(i, 1)} aria-label={`Move ${t.name} down`} className="p-2 disabled:opacity-30">
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </WorkDrawer>
  );
}
