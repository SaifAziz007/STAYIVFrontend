'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { THEME } from '@/components/dashboard/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface Choice {
  value: string;
  label: string;
  count?: number;
}

/** One filter as a dropdown. The button says what is chosen, so nothing else has to. */
export function Picker({
  label,
  choices,
  selected,
  onChange,
  multiple = false,
  any = 'Any',
}: {
  label: string;
  choices: Choice[];
  selected: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  /** Name of the choice that clears the filter; null when one must always be chosen. */
  any?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const names = choices.filter((c) => selected.includes(c.value)).map((c) => c.label);
  const chosen = names.length > 1 ? `${names.length} chosen` : names[0];
  const shown = choices.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  const pick = (value: string) => {
    if (!multiple) {
      onChange([value]);
      setOpen(false);
    } else {
      onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
    }
  };
  const row = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-[var(--cc-sky)]';

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setQuery('');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          // Its generated id differs between server and browser, which React reports as an error.
          aria-controls={undefined}
          className={cn(
            'inline-flex h-10 max-w-64 items-center gap-1.5 rounded-full border px-4 text-[15px]',
            chosen && any !== null
              ? 'border-[var(--cc-teal)] bg-[var(--cc-sky)] font-semibold'
              : 'border-[var(--cc-line)] bg-[var(--cc-card)] hover:bg-[var(--cc-sky)]',
          )}
        >
          <span className="truncate">
            {label}
            {chosen ? `: ${chosen}` : ''}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn(
          THEME,
          'w-72 rounded-2xl border-[var(--cc-line)] bg-[var(--cc-card)] p-2 text-[15px] text-[var(--cc-ink)]',
        )}
      >
        {choices.length > 9 ? (
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${label.toLowerCase()}`}
            aria-label={`Search ${label.toLowerCase()}`}
            className="mb-1 h-10 w-full rounded-lg border border-[var(--cc-line)] bg-transparent px-3 placeholder:text-[var(--cc-mute)]"
          />
        ) : null}
        <div className="max-h-80 overflow-y-auto">
          {any !== null && !query ? (
            <button
              type="button"
              aria-pressed={!selected.length}
              className={row}
              onClick={() => {
                onChange([]);
                setOpen(false);
              }}
            >
              <Check className={cn('h-4 w-4 shrink-0', selected.length && 'invisible')} aria-hidden="true" />
              {any}
            </button>
          ) : null}
          {shown.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={selected.includes(c.value)}
              onClick={() => pick(c.value)}
              className={row}
            >
              <Check
                className={cn('h-4 w-4 shrink-0', !selected.includes(c.value) && 'invisible')}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 break-words">{c.label}</span>
              {c.count !== undefined ? <span className="text-sm text-[var(--cc-mute)]">{c.count}</span> : null}
            </button>
          ))}
          {shown.length === 0 ? <p className="px-3 py-2 text-[var(--cc-mute)]">Nothing matches.</p> : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Search box that reports after the typing pauses. */
export function SearchBox({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout>>();
  // Cleared or changed from outside, for example by "Clear filters".
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  return (
    <input
      type="search"
      value={text}
      aria-label={placeholder}
      placeholder={placeholder}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        clearTimeout(timer);
        setTimer(setTimeout(() => onChange(next.trim()), 300));
      }}
      className={cn(
        'h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 text-[15px] placeholder:text-[var(--cc-mute)]',
        className,
      )}
    />
  );
}
