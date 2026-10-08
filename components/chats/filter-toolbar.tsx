'use client';

import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  type ChatFilters,
  EMPTY_FILTERS,
  QUICK_FILTERS,
  SORT_OPTIONS,
  applyQuickFilter,
  hasActiveFilters,
} from '@/lib/chat-filters';
import { describeFilters } from './active-filter-chips';
import type { ChatFilterOptions } from '@/lib/conversations-api';

interface FilterToolbarProps {
  filters: ChatFilters;
  options: ChatFilterOptions | null;
  onChange: (filters: ChatFilters) => void;
  onOpenPanel: () => void;
}

/**
 * Search, quick filters and sort — the things that should always be one click
 * away. Everything else lives behind "More filters".
 */
export default function FilterToolbar({
  filters,
  options,
  onChange,
  onOpenPanel,
}: FilterToolbarProps) {
  const [searchDraft, setSearchDraft] = useState(filters.search);

  // Keep the box in step when filters are reset or restored from the URL.
  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  // Debounced so typing does not query the database on every keystroke.
  useEffect(() => {
    if (searchDraft === filters.search) return;
    const timer = setTimeout(() => onChange({ ...filters, search: searchDraft }), 400);
    return () => clearTimeout(timer);
  }, [searchDraft, filters, onChange]);

  const activeCount = describeFilters(filters, options).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            className="pl-9 pr-9"
            placeholder="Search chats, guests, listings or reservation codes…"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          {searchDraft && (
            <button
              type="button"
              onClick={() => setSearchDraft('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filters.sort}
            onChange={(event) =>
              onChange({ ...filters, sort: event.target.value as ChatFilters['sort'] })
            }
            aria-label="Sort conversations"
            className="h-9 rounded-md border border-gray-200 dark:border-border bg-white dark:bg-card px-2 text-sm text-gray-700 dark:text-foreground"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <Button variant="outline" className="gap-2 shrink-0" onClick={onOpenPanel}>
            <SlidersHorizontal className="h-4 w-4" />
            More filters
            {activeCount > 0 && <Badge variant="secondary">{activeCount}</Badge>}
          </Button>

          {hasActiveFilters(filters) && (
            <Button
              variant="ghost"
              className="shrink-0"
              onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_FILTERS.map((quick) => {
          const active = filters.quick === quick.value;
          return (
            <button
              key={quick.value}
              type="button"
              onClick={() => onChange(applyQuickFilter(filters, quick.value))}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'border-blue-600 dark:border-blue-500 bg-blue-600 text-white'
                  : 'border-gray-200 dark:border-border text-gray-600 dark:text-muted-foreground hover:bg-gray-50 dark:hover:bg-muted/50',
              )}
            >
              {quick.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
