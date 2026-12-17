'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, ChevronRight, Copy, Download, Loader2, Search, X, ArrowDown, ArrowUp } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { isoDay, titleCase } from './format';

// ── Status pills ─────────────────────────────────────────────────────
const TONES = {
  gray: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-muted dark:text-muted-foreground dark:border-border',
  blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
  red: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900',
  violet: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900',
} as const;
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  open: 'amber', pending: 'amber', new: 'blue', scheduled: 'blue', suggested: 'blue', in_progress: 'violet', sent: 'violet', viewed: 'violet',
  submitted: 'violet', followed_up: 'violet', contacted: 'violet', awaiting_owner: 'amber', onboarding: 'blue', saved: 'blue', pitched: 'violet', qualified: 'violet',
  resolved: 'green', closed: 'gray', done: 'green', approved: 'green', paid: 'green', signed: 'green', accepted: 'green', won: 'green', active: 'green', connected: 'green',
  online: 'green', cleared: 'green', completed: 'green', actioned: 'green', responded: 'green', returned: 'green', reconciled: 'green', verified: 'green',
  flagged: 'red', failed: 'red', offline: 'red', alert: 'red', error: 'red', critical: 'red', urgent: 'red', lost: 'gray', declined: 'gray', expired: 'gray',
  revoked: 'gray', dismissed: 'gray', cancelled: 'gray', refunded: 'gray', removed: 'green', removal_requested: 'violet', reviewed: 'violet', disabled: 'gray',
  high: 'amber', medium: 'blue', normal: 'gray', low: 'gray', paused: 'gray', offboarded: 'gray', away: 'amber',
};

export function Pill({ children, tone = 'gray', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}

export function StatusPill({ value, label }: { value?: string | null; label?: string }) {
  if (!value) return <span className="text-gray-400">—</span>;
  return <Pill tone={STATUS_TONE[value] ?? 'gray'}>{label ?? titleCase(value)}</Pill>;
}

// ── Layout pieces ────────────────────────────────────────────────────
export function Panel({ title, description, actions, children, className, bodyClassName }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn('rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card shadow-sm', className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">{title}</h3>}
            {description && <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>
      )}
      <div className={cn('px-5 pb-4', !title && !actions && 'pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, sub, delta, deltaGoodWhen = 'up', icon, href, tone }: {
  label: string; value: ReactNode; sub?: ReactNode; delta?: number | null; deltaGoodWhen?: 'up' | 'down'; icon?: ReactNode; href?: string; tone?: 'red' | 'amber' | 'green';
}) {
  const good = delta == null ? null : deltaGoodWhen === 'up' ? delta >= 0 : delta <= 0;
  const body = (
    <div className={cn(
      'h-full rounded-xl border bg-white dark:bg-card p-4 shadow-sm transition-colors',
      tone === 'red' ? 'border-red-200 dark:border-red-900' : tone === 'amber' ? 'border-amber-200 dark:border-amber-900' : 'border-gray-200 dark:border-border',
      href && 'hover:border-blue-300 dark:hover:border-blue-800',
    )}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-gray-500 dark:text-muted-foreground">
        <span className="truncate">{label}</span>
        {icon && <span className="shrink-0 text-gray-400">{icon}</span>}
      </div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums text-gray-900 dark:text-foreground">{value}</div>
      <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-muted-foreground min-h-4">
        {delta != null && (
          <span className={cn('inline-flex items-center gap-0.5 font-medium', good ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
            {delta >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
        {sub && <span className="truncate">{sub}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <p className="text-sm font-medium text-gray-900 dark:text-foreground">{title}</p>
      {description && <p className="mt-1 text-sm text-gray-500 dark:text-muted-foreground max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-4 w-4 animate-spin', className)} />;
}

export function CopyButton({ text, label = 'Copy', className, size = 'sm' }: { text: string; label?: string; className?: string; size?: 'sm' | 'icon' }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size={size === 'icon' ? 'icon' : 'sm'}
      className={className}
      onClick={async (e) => {
        e.stopPropagation();
        await navigator.clipboard.writeText(text);
        setDone(true);
        toast.success('Copied to clipboard');
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check /> : <Copy />}
      {size !== 'icon' && label}
    </Button>
  );
}

// ── Filters ──────────────────────────────────────────────────────────
export type FilterOption = { value: string; label: string; count?: number };
export type FilterDef = { key: string; label: string; options: FilterOption[]; multi?: boolean };

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700" aria-label="Clear search">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function FilterSelect({ def, value, onChange }: { def: FilterDef; value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={def.label}
      className={cn('h-9 rounded-md border border-input bg-background px-2.5 text-sm shadow-sm max-w-52 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring', value && 'border-blue-400 text-blue-700 dark:text-blue-300')}
    >
      <option value="">{def.label}: All</option>
      {def.options.map((o) => (
        <option key={o.value} value={o.value}>
          {def.label}: {o.label}{o.count != null ? ` (${o.count})` : ''}
        </option>
      ))}
    </select>
  );
}

/** One row of filters: search, dropdowns, and actions on the right. */
export function FilterBar({ search, onSearch, searchPlaceholder, filters = [], values = {}, onChange, children, onReset }: {
  search?: string; onSearch?: (v: string) => void; searchPlaceholder?: string;
  filters?: FilterDef[]; values?: Record<string, string>; onChange?: (key: string, v: string) => void;
  children?: ReactNode; onReset?: () => void;
}) {
  const active = Object.values(values).filter(Boolean).length + (search ? 1 : 0);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onSearch && <SearchInput value={search ?? ''} onChange={onSearch} placeholder={searchPlaceholder} className="w-full sm:w-64" />}
      {filters.map((f) => (
        <FilterSelect key={f.key} def={f} value={values[f.key] ?? ''} onChange={(v) => onChange?.(f.key, v)} />
      ))}
      {active > 0 && onReset && (
        <Button variant="ghost" size="sm" onClick={onReset} className="text-gray-500">
          <X /> Clear ({active})
        </Button>
      )}
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

// ── Date ranges ──────────────────────────────────────────────────────
export type RangeKey = 'today' | '7d' | '30d' | '90d' | 'mtd' | 'last_month' | 'ytd' | 'custom';
export type DateRange = { key: RangeKey; from: string; to: string };

export function rangeFor(key: RangeKey, custom?: { from: string; to: string }): DateRange {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const daysAgo = (n: number) => new Date(start.getTime() - n * 86_400_000);
  switch (key) {
    case 'today': return { key, from: start.toISOString(), to: now.toISOString() };
    case '7d': return { key, from: daysAgo(7).toISOString(), to: now.toISOString() };
    case '90d': return { key, from: daysAgo(90).toISOString(), to: now.toISOString() };
    case 'mtd': return { key, from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), to: now.toISOString() };
    case 'last_month': return { key, from: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(), to: new Date(now.getFullYear(), now.getMonth(), 1).toISOString() };
    case 'ytd': return { key, from: new Date(now.getFullYear(), 0, 1).toISOString(), to: now.toISOString() };
    case 'custom': return { key, from: new Date(`${custom?.from ?? isoDay(daysAgo(30))}T00:00:00`).toISOString(), to: new Date(`${custom?.to ?? isoDay(now)}T23:59:59`).toISOString() };
    default: return { key: '30d', from: daysAgo(30).toISOString(), to: now.toISOString() };
  }
}

const RANGE_LABELS: Record<RangeKey, string> = { today: 'Today', '7d': '7 days', '30d': '30 days', '90d': '90 days', mtd: 'This month', last_month: 'Last month', ytd: 'Year to date', custom: 'Custom' };

export function RangePicker({ value, onChange, options = ['today', '7d', '30d', 'mtd', '90d', 'custom'] }: { value: DateRange; onChange: (r: DateRange) => void; options?: RangeKey[] }) {
  const [custom, setCustom] = useState({ from: value.from.slice(0, 10), to: value.to.slice(0, 10) });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-gray-200 dark:border-border bg-gray-50 dark:bg-muted/40 p-0.5" role="tablist" aria-label="Date range">
        {options.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={value.key === k}
            onClick={() => onChange(rangeFor(k, custom))}
            className={cn('px-3 py-1 text-xs font-medium rounded-md transition-colors', value.key === k ? 'bg-white dark:bg-card shadow-sm text-gray-900 dark:text-foreground' : 'text-gray-600 dark:text-muted-foreground hover:text-gray-900')}
          >
            {RANGE_LABELS[k]}
          </button>
        ))}
      </div>
      {value.key === 'custom' && (
        <div className="flex items-center gap-1 text-xs">
          <input type="date" value={custom.from} max={custom.to} onChange={(e) => { const c = { ...custom, from: e.target.value }; setCustom(c); onChange(rangeFor('custom', c)); }} className="h-8 rounded-md border border-input bg-background px-2" />
          <span className="text-gray-400">→</span>
          <input type="date" value={custom.to} min={custom.from} onChange={(e) => { const c = { ...custom, to: e.target.value }; setCustom(c); onChange(rangeFor('custom', c)); }} className="h-8 rounded-md border border-input bg-background px-2" />
        </div>
      )}
    </div>
  );
}

// ── Table ────────────────────────────────────────────────────────────
export type Column<T> = {
  key: string;
  header: ReactNode;
  render?: (row: T) => ReactNode;
  className?: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
};

export function DataTable<T extends Record<string, any>>({ columns, rows, loading, empty, onRowClick, rowKey = (r) => r.id, sort, onSort, rowClassName, selectable, selected, onSelect }: {
  columns: Column<T>[]; rows: T[]; loading?: boolean; empty?: ReactNode; onRowClick?: (row: T) => void; rowKey?: (row: T) => string;
  sort?: { field: string; order: 'asc' | 'desc' }; onSort?: (field: string) => void; rowClassName?: (row: T) => string | undefined;
  selectable?: boolean; selected?: Set<string>; onSelect?: (ids: Set<string>) => void;
}) {
  const allSelected = selectable && rows.length > 0 && rows.every((r) => selected?.has(rowKey(r)));
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card">
      <table className="w-full text-sm">
        <thead className="bg-gray-50/80 dark:bg-muted/30 text-xs text-gray-500 dark:text-muted-foreground">
          <tr className="border-b border-gray-200 dark:border-border">
            {selectable && (
              <th className="w-10 px-3">
                <input type="checkbox" aria-label="Select all" checked={!!allSelected} onChange={(e) => onSelect?.(new Set(e.target.checked ? rows.map(rowKey) : []))} />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.key} className={cn('px-3 py-2.5 font-medium whitespace-nowrap', c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                {c.sortable && onSort ? (
                  <button type="button" onClick={() => onSort(c.key)} className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-foreground">
                    {c.header}
                    {sort?.field === c.key && (sort.order === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && !rows.length ? (
            Array.from({ length: 6 }).map((_, i) => (
              <tr key={i} className="border-b border-gray-100 dark:border-border/60">
                {(selectable ? [{ key: '_s' }, ...columns] : columns).map((c) => (
                  <td key={c.key} className="px-3 py-3"><div className="h-4 rounded bg-gray-100 dark:bg-muted animate-pulse" /></td>
                ))}
              </tr>
            ))
          ) : !rows.length ? (
            <tr><td colSpan={columns.length + (selectable ? 1 : 0)}>{empty ?? <EmptyState title="Nothing here yet" description="Try changing the filters." />}</td></tr>
          ) : (
            rows.map((r) => {
              const id = rowKey(r);
              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn('border-b border-gray-100 dark:border-border/60 last:border-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-blue-50/40 dark:hover:bg-muted/40', loading && 'opacity-60', rowClassName?.(r))}
                >
                  {selectable && (
                    <td className="px-3" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label="Select row" checked={!!selected?.has(id)} onChange={(e) => { const n = new Set(selected); if (e.target.checked) n.add(id); else n.delete(id); onSelect?.(n); }} />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cn('px-3 py-2.5 align-middle', c.align === 'right' ? 'text-right tabular-nums' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                      {c.render ? c.render(r) : (r[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, totalPages, total, onPage, label = 'results' }: { page: number; totalPages: number; total: number; onPage: (p: number) => void; label?: string }) {
  return (
    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-muted-foreground px-1">
      <span>{total.toLocaleString()} {label}</span>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
          <span>Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight /></Button>
        </div>
      )}
    </div>
  );
}

export function ExportButton({ onExport, label = 'Export CSV' }: { onExport: () => Promise<unknown>; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={async () => { setBusy(true); try { await onExport(); } catch { toast.error('Export failed'); } finally { setBusy(false); } }}>
      {busy ? <Spinner /> : <Download />} {label}
    </Button>
  );
}

// ── Side drawer ──────────────────────────────────────────────────────
export function Drawer({ open, onClose, title, subtitle, children, footer, width = 'max-w-xl' }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" onClick={onClose} />
      <div className={cn('relative h-full w-full bg-white dark:bg-card shadow-2xl flex flex-col animate-in slide-in-from-right duration-200', width)}>
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 dark:border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900 dark:text-foreground truncate">{title}</h2>
            {subtitle && <div className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">{subtitle}</div>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-muted hover:text-gray-700" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">{children}</div>
        {footer && <div className="border-t border-gray-200 dark:border-border px-5 py-3 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium text-gray-500 dark:text-muted-foreground mb-1">{label}</div>
      <div className="text-sm text-gray-900 dark:text-foreground">{children}</div>
    </div>
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn('w-full rounded-md border border-input bg-background p-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring', props.className)} />;
}

export function Select({ value, onChange, options, className, placeholder, ariaLabel }: { value: string; onChange: (v: string) => void; options: FilterOption[]; className?: string; placeholder?: string; ariaLabel?: string }) {
  return (
    <select value={value} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value)} className={cn('h-9 rounded-md border border-input bg-background px-2.5 text-sm shadow-sm', className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Small async-action button that shows a spinner and toasts errors. */
export function ActionButton({ onClick, children, variant = 'outline', size = 'sm', className, disabled, title }: { onClick: () => Promise<unknown> | void; children: ReactNode; variant?: 'outline' | 'default' | 'ghost' | 'secondary' | 'destructive'; size?: 'sm' | 'default' | 'icon'; className?: string; disabled?: boolean; title?: string }) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      title={title}
      disabled={busy || disabled}
      onClick={async (e) => {
        e.stopPropagation();
        setBusy(true);
        try {
          await onClick();
        } catch (err: any) {
          const m = err?.response?.data?.message;
          toast.error((Array.isArray(m) ? m[0] : m) || err?.message || 'Action failed');
        } finally {
          if (mounted.current) setBusy(false);
        }
      }}
    >
      {busy && <Spinner />}
      {children}
    </Button>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-border">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn('-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors', value === t.value ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-foreground')}
        >
          {t.label}
          {t.count != null && <span className="ml-1.5 rounded-full bg-gray-100 dark:bg-muted px-1.5 py-0.5 text-[11px] text-gray-600 dark:text-muted-foreground">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function useMemoOnce<T>(f: () => T) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(f, []);
}
