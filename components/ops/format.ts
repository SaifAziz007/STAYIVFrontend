export const money = (n: number | null | undefined, opts: { cents?: boolean; currency?: string } = {}) =>
  n == null || Number.isNaN(n)
    ? '—'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: opts.currency ?? 'USD',
        maximumFractionDigits: opts.cents ? 2 : 0,
        minimumFractionDigits: opts.cents ? 2 : 0,
      }).format(n);

export const compactMoney = (n: number | null | undefined) =>
  n == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const num = (n: number | null | undefined, digits = 0) =>
  n == null || Number.isNaN(n) ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n);

export const pct = (n: number | null | undefined, digits = 1) => (n == null ? '—' : `${num(n, digits)}%`);

export const minutes = (m: number | null | undefined) => {
  if (m == null) return '—';
  if (m < 1) return '<1 min';
  if (m < 60) return `${Math.round(m)} min`;
  const h = m / 60;
  return h < 24 ? `${num(h, 1)} h` : `${num(h / 24, 1)} d`;
};

export const date = (d: string | Date | null | undefined, withTime = false) => {
  if (!d) return '—';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '—';
  return x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
};

export const ago = (d: string | Date | null | undefined) => {
  if (!d) return '—';
  const diff = Date.now() - new Date(d).getTime();
  const future = diff < 0;
  const s = Math.abs(diff) / 1000;
  const v = s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d`;
  if (v === 'just now') return v;
  return future ? `in ${v}` : `${v} ago`;
};

export const titleCase = (s: string | null | undefined) =>
  (s ?? '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
