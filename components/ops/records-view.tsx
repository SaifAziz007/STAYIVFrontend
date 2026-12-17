'use client';

import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { exportResource, recordsApi, type Query } from '@/lib/ops-api';
import { DataTable, ExportButton, FilterBar, Pagination, useDebounced, type Column, type FilterDef, type FilterOption } from './ui';
import { useRecords } from './use-records';
import { titleCase } from './format';

export type RecordsFilter = {
  key: string;
  label: string;
  /** Fixed options; when omitted they are loaded from the data (group-by counts). */
  options?: FilterOption[];
  /** Pretty-print loaded option values. */
  format?: (v: string) => string;
};

/** Options for a filter from the resource's own data, with counts. */
function useFilterOptions(resource: string, filters: RecordsFilter[], base: Query) {
  const [loaded, setLoaded] = useState<Record<string, FilterOption[]>>({});
  const dynamic = filters.filter((f) => !f.options).map((f) => f.key).join(',');
  const baseKey = JSON.stringify(base);
  useEffect(() => {
    if (!dynamic) return;
    let live = true;
    Promise.all(
      dynamic.split(',').map(async (key) => {
        try {
          const r = await recordsApi.aggregate(resource, { ...JSON.parse(baseKey), groupBy: key });
          return [key, r.groups.filter((g) => g[key] != null && g[key] !== '').map((g) => ({ value: String(g[key]), label: String(g[key]), count: g.count }))] as const;
        } catch {
          return [key, []] as const;
        }
      }),
    ).then((entries) => live && setLoaded(Object.fromEntries(entries)));
    return () => {
      live = false;
    };
  }, [resource, dynamic, baseKey]);
  return filters.map<FilterDef>((f) => ({
    key: f.key,
    label: f.label,
    options: f.options ?? (loaded[f.key] ?? []).map((o) => ({ ...o, label: f.format ? f.format(o.value) : titleCase(o.label) })),
  }));
}

/**
 * Filterable, searchable, sortable, paginated, exportable view of any records resource.
 * Filters start from URL params (?status=open) so dashboard links land pre-filtered.
 */
function RecordsViewInner<T extends Record<string, any>>({
  resource, columns, filters = [], base = {}, searchPlaceholder, defaultSort, pageSize = 25, onRowClick, toolbar, reloadKey, rowClassName, render, selectable, selection,
}: {
  resource: string;
  columns: Column<T>[];
  filters?: RecordsFilter[];
  /** Fixed query (always applied). */
  base?: Query;
  searchPlaceholder?: string;
  defaultSort?: { field: string; order: 'asc' | 'desc' };
  pageSize?: number;
  onRowClick?: (row: T) => void;
  toolbar?: ReactNode;
  /** Change to force a reload (after an action). */
  reloadKey?: unknown;
  rowClassName?: (row: T) => string | undefined;
  /** Replace the table (e.g. card grid) — receives the rows. */
  render?: (rows: T[], loading: boolean) => ReactNode;
  selectable?: boolean;
  selection?: { selected: Set<string>; onSelect: (s: Set<string>) => void };
}) {
  const params = useSearchParams();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(filters.map((f) => [f.key, params?.get(f.key) ?? ''])));
  const [search, setSearch] = useState(params?.get('q') ?? '');
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const defs = useFilterOptions(resource, filters, base);

  const query = useMemo<Query>(() => ({ ...base, ...values, q, sort: sort?.field, order: sort?.order, page, limit: pageSize }), [base, values, q, sort, page, pageSize]);
  const list = useRecords<T>(resource, query);
  useEffect(() => {
    if (reloadKey !== undefined) list.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const exportQuery = { ...base, ...values, q, sort: sort?.field, order: sort?.order };
  return (
    <div className="space-y-3">
      <FilterBar
        search={search}
        onSearch={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder={searchPlaceholder}
        filters={defs}
        values={values}
        onChange={(k, v) => { setValues((p) => ({ ...p, [k]: v })); setPage(1); }}
        onReset={() => { setValues(Object.fromEntries(filters.map((f) => [f.key, '']))); setSearch(''); setPage(1); }}
      >
        {toolbar}
        <ExportButton onExport={() => exportResource(resource, exportQuery)} />
      </FilterBar>
      {list.error && <p className="text-sm text-red-600">{list.error}</p>}
      {render ? (
        render(list.rows, list.loading)
      ) : (
        <DataTable
          columns={columns}
          rows={list.rows}
          loading={list.loading}
          onRowClick={onRowClick}
          sort={sort}
          onSort={(f) => setSort((s) => (s?.field === f ? { field: f, order: s.order === 'asc' ? 'desc' : 'asc' } : { field: f, order: 'desc' }))}
          rowClassName={rowClassName}
          selectable={selectable}
          selected={selection?.selected}
          onSelect={selection?.onSelect}
        />
      )}
      <Pagination page={list.page} totalPages={list.totalPages} total={list.total} onPage={setPage} />
    </div>
  );
}

type RecordsViewProps<T extends Record<string, any>> = Parameters<typeof RecordsViewInner<T>>[0];

export function RecordsView<T extends Record<string, any>>(props: RecordsViewProps<T>) {
  return (
    <Suspense fallback={<div className="h-40 rounded-xl bg-gray-50 dark:bg-muted/30 animate-pulse" />}>
      <RecordsViewInner {...props} />
    </Suspense>
  );
}
