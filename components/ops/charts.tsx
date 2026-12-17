'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Series slot 1 from the reference palette (light / dark steps). */
const SERIES = 'text-[#257de0] dark:text-[#338ced]';

type Point = { label: string; value: number };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * Single-series trend (area + 2px line) with a crosshair tooltip.
 * One series → no legend; the panel title names it.
 */
export function TrendChart({ data, format = (v) => String(v), height = 180, formatLabel = (l) => l, ariaLabel }: {
  data: Point[]; format?: (v: number) => string; height?: number; formatLabel?: (l: string) => string; ariaLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 44, r: 8, t: 10, b: 22 };
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const area = data.length ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : '';
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  if (!data.length) return <div className="h-40 flex items-center justify-center text-sm text-gray-400">No data for this period</div>;

  return (
    <div ref={ref} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-gray-200 dark:stroke-gray-700" strokeWidth={1} strokeDasharray={t ? '2 4' : undefined} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-gray-500 dark:fill-gray-400 text-[11px]">{format(t)}</text>
          </g>
        ))}
        {data.map((d, i) => (i % labelEvery === 0 || i === data.length - 1 ? (
          <text key={d.label} x={x(i)} y={H - 4} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} className="fill-gray-500 dark:fill-gray-400 text-[11px]">{formatLabel(d.label)}</text>
        ) : null))}
        <g className={SERIES}>
          <path d={area} fill="currentColor" opacity={0.12} />
          <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} className="stroke-gray-400 dark:stroke-gray-500" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(data[hover].value)} r={4.5} fill="currentColor" className="stroke-white dark:stroke-[#191919]" strokeWidth={2} />
            </>
          )}
        </g>
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border border-gray-200 dark:border-border bg-white dark:bg-card px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover].value) / H) * 100}%`, marginTop: -8 }}
        >
          <div className="text-gray-500 dark:text-muted-foreground">{formatLabel(data[hover].label)}</div>
          <div className="font-semibold tabular-nums text-gray-900 dark:text-foreground">{format(data[hover].value)}</div>
        </div>
      )}
    </div>
  );
}

/** Ranked horizontal bars: magnitude by length, sorted by value, labels and values as text. */
export function BarList({ data, format = (v) => String(v), max: maxIn, limit = 10, extra }: {
  data: { label: string; value: number; href?: string; hint?: ReactNode }[]; format?: (v: number) => string; max?: number; limit?: number; extra?: (d: { label: string; value: number }) => ReactNode;
}) {
  const rows = useMemo(() => [...data].sort((a, b) => b.value - a.value).slice(0, limit), [data, limit]);
  const max = maxIn ?? Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <div className="py-6 text-center text-sm text-gray-400">No data</div>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="group" title={`${r.label}: ${format(r.value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-gray-700 dark:text-foreground">{r.label}</span>
            <span className="shrink-0 tabular-nums font-medium text-gray-900 dark:text-foreground">
              {format(r.value)}
              {extra && <span className="ml-2 text-xs font-normal text-gray-500">{extra(r)}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-muted overflow-hidden">
            <div className={cn('h-full rounded-full bg-current group-hover:opacity-80', SERIES)} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Vertical columns for an ordered distribution (lead time, length of stay, ratings). */
export function Columns({ data, format = (v) => String(v), height = 140, ariaLabel }: { data: Point[]; format?: (v: number) => string; height?: number; ariaLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {data.map((d, i) => (
          <div key={d.label} className="relative flex-1 h-full flex flex-col justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 whitespace-nowrap rounded-md border border-gray-200 dark:border-border bg-white dark:bg-card px-2 py-1 text-xs shadow-md z-10">
                <span className="text-gray-500">{d.label}: </span><span className="font-semibold tabular-nums">{format(d.value)}</span>
              </div>
            )}
            <div className={cn('w-full rounded-t-[4px] bg-current transition-opacity', SERIES, hover != null && hover !== i && 'opacity-50')} style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px]">
        {data.map((d) => <div key={d.label} className="flex-1 text-center text-[11px] text-gray-500 dark:text-muted-foreground truncate">{d.label}</div>)}
      </div>
    </div>
  );
}

/** Thin meter for a 0–100 share (occupancy, completion). */
export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full rounded-full bg-gray-100 dark:bg-muted overflow-hidden', className)} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full bg-current', SERIES)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
