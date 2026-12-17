'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, CornerDownLeft, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { authApi } from '@/lib/auth';
import { allDestinations } from '@/lib/navigation';

/** Ctrl/Cmd+K: jump to any page, or hand the text to Ask AI. */
export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('stayiv:command-palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('stayiv:command-palette', onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
      setTimeout(() => input.current?.focus(), 10);
    }
  }, [open]);

  const all = useMemo(() => (open ? allDestinations(authApi.getUser()) : []), [open]);
  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = terms.length ? all.filter((d) => terms.every((t) => `${d.name} ${d.description} ${d.keywords} ${d.group}`.toLowerCase().includes(t))) : all;
    return hits.slice(0, 12);
  }, [all, q]);

  const go = useCallback((href: string) => {
    setOpen(false);
    router.push(href);
  }, [router]);

  const askAi = () => go(`/ai-assistant?q=${encodeURIComponent(q)}`);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4" role="dialog" aria-modal="true" aria-label="Find anything">
      <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-gray-200 dark:border-border bg-white dark:bg-card shadow-2xl">
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-border px-4">
          <Search className="h-4 w-4 text-gray-400" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === 'Enter') { e.preventDefault(); if (idx < results.length) go(results[idx].href); else if (q) askAi(); }
            }}
            placeholder="Jump to a page or feature — or ask AI a question…"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto py-2">
          {results.map((r, i) => {
            const Icon = r.icon;
            return (
              <li key={r.href}>
                <button
                  type="button"
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => go(r.href)}
                  className={cn('flex w-full items-center gap-3 px-4 py-2 text-left text-sm', i === idx && 'bg-blue-50 dark:bg-muted')}
                >
                  <Icon className="h-4 w-4 shrink-0 text-gray-400" />
                  <span className="flex-1 min-w-0">
                    <span className="block truncate font-medium text-gray-900 dark:text-foreground">{r.name}</span>
                    <span className="block truncate text-xs text-gray-500">{r.description}</span>
                  </span>
                  <span className="text-[11px] text-gray-400">{r.group}</span>
                </button>
              </li>
            );
          })}
          {q && (
            <li>
              <button type="button" onMouseEnter={() => setIdx(results.length)} onClick={askAi} className={cn('flex w-full items-center gap-3 px-4 py-2 text-left text-sm', idx === results.length && 'bg-blue-50 dark:bg-muted')}>
                <Bot className="h-4 w-4 text-violet-500" />
                <span className="flex-1 truncate">Ask AI: <span className="font-medium">“{q}”</span></span>
                <CornerDownLeft className="h-3.5 w-3.5 text-gray-400" />
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
