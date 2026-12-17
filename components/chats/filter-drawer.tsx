'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import {
  type ChatFilters,
  EMPTY_FILTERS,
  STAY_STATUSES,
  MESSAGE_STATUSES,
  MOOD_OPTIONS,
  DATE_PRESETS,
  type DatePreset,
  resolvePreset,
  resolveCustomRange,
} from '@/lib/chat-filters';
import type { ChatFilterOptions } from '@/lib/conversations-api';

/** How many listings to render before the list needs searching to narrow it. */
const LISTING_RENDER_CAP = 60;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-muted-foreground">
        {title}
      </h3>
      {children}
    </div>
  );
}

function CheckRow({
  checked,
  onToggle,
  label,
  count,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  count?: number;
}) {
  return (
    <label className="flex items-center gap-2.5 py-1 cursor-pointer text-sm text-gray-700 dark:text-foreground">
      <Checkbox checked={checked} onCheckedChange={onToggle} />
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span className="text-xs text-gray-400 dark:text-muted-foreground">{count}</span>
      )}
    </label>
  );
}

/** A preset + custom-range picker for one date field. */
function DateRangeField({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
}) {
  const [preset, setPreset] = useState<DatePreset | ''>(from || to ? 'custom' : '');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const apply = (next: DatePreset | '') => {
    setPreset(next);
    if (!next) return onChange(undefined, undefined);
    if (next === 'custom') {
      const range = resolveCustomRange(customFrom, customTo);
      return onChange(range.from, range.to);
    }
    const range = resolvePreset(next);
    onChange(range?.from, range?.to);
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700 dark:text-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {DATE_PRESETS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => apply(preset === option.value ? '' : option.value)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs transition-colors',
              preset === option.value
                ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-gray-200 dark:border-border text-gray-600 dark:text-muted-foreground hover:bg-gray-50 dark:hover:bg-muted/50',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={customFrom}
            onChange={(e) => {
              setCustomFrom(e.target.value);
              const range = resolveCustomRange(e.target.value, customTo);
              onChange(range.from, range.to);
            }}
          />
          <span className="text-xs text-gray-400">to</span>
          <Input
            type="date"
            value={customTo}
            onChange={(e) => {
              setCustomTo(e.target.value);
              const range = resolveCustomRange(customFrom, e.target.value);
              onChange(range.from, range.to);
            }}
          />
        </div>
      )}
    </div>
  );
}

interface FilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ChatFilters;
  options: ChatFilterOptions | null;
  onApply: (filters: ChatFilters) => void;
}

/**
 * Right-side filter panel. Edits are held locally and only sent on Apply, so a
 * portfolio-sized query does not run on every checkbox click — quick filters in
 * the toolbar are the immediate path.
 */
export default function FilterDrawer({
  open,
  onOpenChange,
  filters,
  options,
  onApply,
}: FilterDrawerProps) {
  const [draft, setDraft] = useState<ChatFilters>(filters);
  const [listingQuery, setListingQuery] = useState('');

  useEffect(() => {
    if (open) setDraft(filters);
  }, [open, filters]);

  const toggle = (key: keyof ChatFilters, value: string) => {
    const current = (draft[key] as string[]) ?? [];
    setDraft({
      ...draft,
      [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
      quick: 'all',
    } as ChatFilters);
  };

  const listings = useMemo(() => {
    const all = options?.listings ?? [];
    const query = listingQuery.trim().toLowerCase();
    const matched = query ? all.filter((l) => l.name.toLowerCase().includes(query)) : all;
    return { matched: matched.slice(0, LISTING_RENDER_CAP), total: matched.length };
  }, [options, listingQuery]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/30"
        onClick={() => onOpenChange(false)}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="Chat filters"
        className="fixed right-0 top-0 z-50 h-full w-full sm:w-[420px] bg-white dark:bg-card border-l border-gray-200 dark:border-border shadow-xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-border">
          <h2 className="font-semibold text-gray-900 dark:text-foreground">Filters</h2>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          <Section title="Stay">
            <div className="space-y-1">
              {STAY_STATUSES.map((status) => (
                <CheckRow
                  key={status.value}
                  label={status.label}
                  checked={draft.stayStatuses.includes(status.value)}
                  onToggle={() => toggle('stayStatuses', status.value)}
                />
              ))}
            </div>
            <DateRangeField
              label="Check-in date"
              from={draft.checkInFrom}
              to={draft.checkInTo}
              onChange={(from, to) =>
                setDraft({ ...draft, checkInFrom: from, checkInTo: to, quick: 'all' })
              }
            />
            <DateRangeField
              label="Check-out date"
              from={draft.checkOutFrom}
              to={draft.checkOutTo}
              onChange={(from, to) =>
                setDraft({ ...draft, checkOutFrom: from, checkOutTo: to, quick: 'all' })
              }
            />
            <DateRangeField
              label="Staying during"
              from={draft.stayFrom}
              to={draft.stayTo}
              onChange={(from, to) =>
                setDraft({ ...draft, stayFrom: from, stayTo: to, quick: 'all' })
              }
            />
          </Section>

          <Section title="Reservation">
            <div className="space-y-1">
              {(options?.reservationStatuses ?? []).map((status) => (
                <CheckRow
                  key={status.value}
                  label={status.value}
                  count={status.count}
                  checked={draft.reservationStatuses.includes(status.value)}
                  onToggle={() => toggle('reservationStatuses', status.value)}
                />
              ))}
            </div>
            <Input
              placeholder="Reservation code or id"
              value={draft.reservationId ?? ''}
              onChange={(e) =>
                setDraft({ ...draft, reservationId: e.target.value || undefined, quick: 'all' })
              }
            />
          </Section>

          <Section title="Channel">
            <div className="space-y-1">
              {(options?.channels ?? []).map((channel) => (
                <CheckRow
                  key={channel.value}
                  label={channel.value}
                  count={channel.count}
                  checked={draft.channels.includes(channel.value)}
                  onToggle={() => toggle('channels', channel.value)}
                />
              ))}
            </div>
          </Section>

          <Section title="Listing">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <Input
                className="pl-8"
                placeholder="Search listings…"
                value={listingQuery}
                onChange={(e) => setListingQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className="text-blue-600 dark:text-blue-400 hover:underline"
                onClick={() =>
                  setDraft({
                    ...draft,
                    listingIds: listings.matched.map((l) => l.id),
                    quick: 'all',
                  })
                }
              >
                Select shown
              </button>
              <button
                type="button"
                className="text-gray-500 dark:text-muted-foreground hover:underline"
                onClick={() => setDraft({ ...draft, listingIds: [], quick: 'all' })}
              >
                Clear
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {listings.matched.map((listing) => (
                <CheckRow
                  key={listing.id}
                  label={listing.name}
                  count={listing.count}
                  checked={draft.listingIds.includes(listing.id)}
                  onToggle={() => toggle('listingIds', listing.id)}
                />
              ))}
              {listings.total > listings.matched.length && (
                <p className="pt-1 text-xs text-gray-400 dark:text-muted-foreground">
                  Showing {listings.matched.length} of {listings.total} — search to narrow.
                </p>
              )}
              {listings.total === 0 && (
                <p className="py-2 text-xs text-gray-400 dark:text-muted-foreground">
                  No listings match.
                </p>
              )}
            </div>
          </Section>

          <Section title="Communication">
            <div className="space-y-1">
              {MESSAGE_STATUSES.map((status) => (
                <CheckRow
                  key={status.value}
                  label={status.label}
                  checked={draft.messageStatuses.includes(status.value)}
                  onToggle={() => toggle('messageStatuses', status.value)}
                />
              ))}
            </div>
          </Section>

          <Section title="AI">
            <div className="space-y-1">
              {[
                { value: 'critical', label: 'Priority: critical' },
                { value: 'high', label: 'Priority: high' },
                { value: 'normal', label: 'Priority: normal' },
                { value: 'low', label: 'Priority: can wait' },
              ].map((p) => (
                <CheckRow
                  key={p.value}
                  label={p.label}
                  checked={draft.priorities.includes(p.value)}
                  onToggle={() => toggle('priorities', p.value)}
                />
              ))}
              {MOOD_OPTIONS.map((mood) => (
                <CheckRow
                  key={mood.value}
                  label={mood.label}
                  checked={draft.moods.includes(mood.value)}
                  onToggle={() => toggle('moods', mood.value)}
                />
              ))}
              <CheckRow
                label="Has issue alert"
                checked={draft.hasIssueAlert}
                onToggle={() =>
                  setDraft({ ...draft, hasIssueAlert: !draft.hasIssueAlert, quick: 'all' })
                }
              />
              <CheckRow
                label="Needs attention"
                checked={draft.needsAttention}
                onToggle={() =>
                  setDraft({ ...draft, needsAttention: !draft.needsAttention, quick: 'all' })
                }
              />
              <CheckRow
                label="Early check-in requested"
                checked={draft.earlyCheckin}
                onToggle={() =>
                  setDraft({ ...draft, earlyCheckin: !draft.earlyCheckin, quick: 'all' })
                }
              />
              <CheckRow
                label="Late check-out requested"
                checked={draft.lateCheckout}
                onToggle={() =>
                  setDraft({ ...draft, lateCheckout: !draft.lateCheckout, quick: 'all' })
                }
              />
            </div>
          </Section>

          <Section title="Team">
            <div className="space-y-1">
              <CheckRow
                label="Unassigned"
                checked={draft.assignedTo.includes('unassigned')}
                onToggle={() => toggle('assignedTo', 'unassigned')}
              />
              {(options?.teamMembers ?? []).map((member) => (
                <CheckRow
                  key={member.id}
                  label={member.name}
                  checked={draft.assignedTo.includes(member.id)}
                  onToggle={() => toggle('assignedTo', member.id)}
                />
              ))}
            </div>
            <p className="text-xs text-gray-400 dark:text-muted-foreground">
              A chat counts as assigned once a team member claims it, or someone assigns it from the chat list.
            </p>
          </Section>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200 dark:border-border">
          <Button
            variant="outline"
            onClick={() => setDraft({ ...EMPTY_FILTERS, search: draft.search, sort: draft.sort })}
          >
            Clear all
          </Button>
          <Button
            onClick={() => {
              onApply(draft);
              onOpenChange(false);
            }}
          >
            Apply filters
          </Button>
        </div>
      </aside>
    </>
  );
}
