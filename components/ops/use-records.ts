'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { recordsApi, type ListResult, type Query } from '@/lib/ops-api';

/** List a records resource with filters; refetches when the query changes. */
export function useRecords<T = any>(resource: string, query: Query, enabled = true) {
  const [res, setRes] = useState<ListResult<T>>({ data: [], total: 0, page: 1, limit: 25, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const r = await recordsApi.list<T>(resource, JSON.parse(key));
      if (n === seq.current) {
        setRes(r);
        setError(null);
      }
    } catch (e: any) {
      if (n === seq.current) setError(e?.response?.data?.message ?? 'Could not load data');
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [resource, key, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...res, rows: res.data, loading, error, reload: load, setRows: (rows: T[]) => setRes((r) => ({ ...r, data: rows })) };
}

/** Fetch anything once (and on deps change). */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await fn();
      if (n === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e: any) {
      if (n === seq.current) setError(e?.response?.data?.message ?? 'Could not load data');
    } finally {
      if (n === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    load();
  }, [load]);
  return { data, loading, error, reload: load, setData };
}

/** Page-local filter state with reset. */
export function useFilters<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  return {
    values,
    set: (k: keyof T | string, v: string) => setValues((p) => ({ ...p, [k]: v })),
    reset: () => setValues(initial),
  };
}
