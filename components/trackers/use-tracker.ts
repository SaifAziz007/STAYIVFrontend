'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { plural } from '@/components/dashboard/ui';
import { errorMessage } from '@/lib/ops-api';
import { TRACKER_CHANGED, trackersApi, type TrackerDetail, type Values } from '@/lib/trackers-api';

export interface Patch {
  id: string;
  values: Values;
}

const put = (t: TrackerDetail, patches: Patch[], me: string | null): TrackerDetail => {
  const by = new Map(patches.map((p) => [p.id, p.values]));
  const now = new Date().toISOString();
  return {
    ...t,
    rows: t.rows.map((r) => {
      const values = by.get(r.id);
      return values ? { ...r, values: { ...r.values, ...values }, updatedAt: now, updatedById: me ?? r.updatedById } : r;
    }),
  };
};

/** One tracker that shows changes at once, saves them, and follows what others change. */
export function useTracker(id: string, me: string | null, onGone: () => void) {
  const [tracker, setTracker] = useState<TrackerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(0);
  const latest = useRef<TrackerDetail | null>(null);
  const pending = useRef(0);
  const version = useRef(0);
  const alive = useRef(true);
  const gone = useRef(onGone);
  const undo = useRef<(() => Promise<unknown>)[]>([]);
  useEffect(() => {
    gone.current = onGone;
  });

  const show = useCallback((next: TrackerDetail) => {
    latest.current = next;
    setTracker(next);
  }, []);

  const load = useCallback(async (): Promise<void> => {
    const at = version.current;
    try {
      const next = await trackersApi.get(id);
      // Something was typed while this was on its way; the last save loads it again.
      if (!alive.current || at !== version.current || pending.current) return;
      show(next);
      setError(null);
    } catch (e) {
      if (!alive.current) return;
      if ((e as { response?: { status?: number } }).response?.status === 404) gone.current();
      else if (!latest.current) setError(errorMessage(e, 'The tracker did not load.'));
    }
  }, [id, show]);

  useEffect(() => {
    alive.current = true;
    let timer = setTimeout(() => void load());
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 250);
    };
    const onChanged = (e: Event) => {
      if ((e as CustomEvent<{ trackerId: string }>).detail?.trackerId === id) soon();
    };
    // A phone or laptop that slept has missed the live messages.
    const onVisible = () => document.visibilityState === 'visible' && soon();
    window.addEventListener(TRACKER_CHANGED, onChanged);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      window.removeEventListener(TRACKER_CHANGED, onChanged);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [id, load]);

  useEffect(() => {
    if (!saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saving]);

  /** Saves something, then loads the tracker as it is stored. Resolves to null when it failed. */
  const save = useCallback(
    async <T>(work: () => Promise<T>, failed = 'This was not saved.'): Promise<T | null> => {
      version.current++;
      pending.current++;
      setSaving((n) => n + 1);
      let result: T | null = null;
      try {
        result = await work();
      } catch (e) {
        toast.error(errorMessage(e, failed));
      }
      pending.current--;
      setSaving((n) => n - 1);
      if (!pending.current) await load();
      return result;
    },
    [load],
  );

  const remember = useCallback((back: () => Promise<unknown>) => {
    undo.current = [...undo.current.slice(-49), back];
  }, []);

  const apply = useCallback(
    (patches: Patch[]) => {
      if (latest.current) show(put(latest.current, patches, me));
      return save(() =>
        patches.length === 1
          ? trackersApi.changeRow(id, patches[0].id, patches[0].values)
          : trackersApi.changeRows(id, patches),
      );
    },
    [id, me, save, show],
  );

  /** Changes cells and remembers what they were. */
  const change = useCallback(
    (patches: Patch[]) => {
      const rows = new Map(latest.current?.rows.map((r) => [r.id, r.values]));
      const before: Patch[] = patches.map((p) => ({
        id: p.id,
        values: Object.fromEntries(Object.keys(p.values).map((c) => [c, rows.get(p.id)?.[c] ?? null])),
      }));
      if (!patches.length || JSON.stringify(before.map((b) => b.values)) === JSON.stringify(patches.map((p) => p.values))) return;
      remember(() => apply(before));
      void apply(patches);
    },
    [apply, remember],
  );

  const addRow = useCallback(
    async (values: Values, afterId?: string): Promise<string | null> => {
      const made = await save(() => trackersApi.addRow(id, values, afterId), 'The item was not added.');
      if (!made) return null;
      const t = latest.current;
      // Another save may still be on its way, so the loaded copy can come later.
      if (t && !t.rows.some((r) => r.id === made.id)) {
        const now = new Date().toISOString();
        const who = me ?? t.createdById;
        show({
          ...t,
          rows: [...t.rows, { id: made.id, values, createdAt: now, updatedAt: now, createdById: who, updatedById: who, comments: 0 }],
        });
      }
      remember(() => save(() => trackersApi.removeRows(id, [made.id])));
      return made.id;
    },
    [id, me, remember, save, show],
  );

  const removeRows = useCallback(
    (ids: string[]) => {
      if (latest.current) show({ ...latest.current, rows: latest.current.rows.filter((r) => !ids.includes(r.id)) });
      const back = () => save(() => trackersApi.restoreRows(id, ids));
      remember(back);
      void save(() => trackersApi.removeRows(id, ids)).then((done) => {
        if (done)
          toast.success(`Deleted ${plural(ids.length, 'item')}`, {
            action: {
              label: 'Undo',
              onClick: () => {
                undo.current = undo.current.filter((u) => u !== back);
                void back();
              },
            },
          });
      });
    },
    [id, remember, save, show],
  );

  const paste = useCallback(
    async (rowIds: string[], columnIds: string[], cells: string[][]) => {
      const was = latest.current;
      if (!was) return;
      const before: Patch[] = was.rows
        .filter((r) => rowIds.includes(r.id))
        .map((r) => ({ id: r.id, values: Object.fromEntries(columnIds.map((c) => [c, r.values[c] ?? null])) }));
      const had = new Set(was.rows.map((r) => r.id));
      const done = await save(() => trackersApi.paste(id, { rowIds, columnIds, cells }), 'Nothing was pasted.');
      if (!done) return;
      const added = done.added ? (latest.current?.rows ?? []).filter((r) => !had.has(r.id)).map((r) => r.id).slice(-done.added) : [];
      remember(async () => {
        if (before.length) await apply(before);
        if (added.length) await save(() => trackersApi.removeRows(id, added));
      });
      if (done.skipped)
        toast.warning(`${plural(done.skipped, 'value')} did not fit the column and ${done.skipped === 1 ? 'was' : 'were'} left out.`);
      else if (done.added) toast.success(`Added ${plural(done.added, 'item')}`);
    },
    [apply, id, remember, save],
  );

  const undoLast = useCallback(() => {
    const back = undo.current.pop();
    if (back) void back();
    else toast('There is nothing to undo.');
  }, []);

  return { tracker, error, saving: saving > 0, load, save, change, addRow, removeRows, paste, undoLast };
}
export type TrackerStore = ReturnType<typeof useTracker>;
