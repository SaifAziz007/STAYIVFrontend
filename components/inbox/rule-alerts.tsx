'use client';

import { useState } from 'react';
import { AlertTriangle, BookOpenCheck, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { elapsed } from '@/components/dashboard/ui';
import type { ChatContext } from '@/lib/inbox-api';
import { errorMessage } from '@/lib/ops-api';
import { rulesApi, type RuleFlag } from '@/lib/rules-api';
import { cn } from '@/lib/utils';

const link = 'py-1 font-semibold underline underline-offset-4';

export function FlagButtons({ flag, onChanged }: { flag: RuleFlag; onChanged: () => void }) {
  const close = async (status: RuleFlag['status'], message: string) => {
    try {
      await rulesApi.closeFlag(flag.id, status);
      toast.success(message, {
        action: {
          label: 'Undo',
          onClick: () =>
            void rulesApi
              .closeFlag(flag.id, 'open')
              .then(onChanged)
              .catch((e) => toast.error(errorMessage(e, 'It could not be undone.'))),
        },
      });
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
    }
  };
  return (
    <span className="flex flex-wrap gap-x-4">
      <button type="button" className={link} onClick={() => void close('resolved', 'Marked as fixed')}>
        Fixed
      </button>
      <button type="button" className={link} onClick={() => void close('not_a_problem', 'Marked as not a problem')}>
        Not a problem
      </button>
    </span>
  );
}

/** What someone must know before answering: broken rules first, then rules that matter or changed. */
export function RuleAlerts({ context, now, onChanged }: { context: ChatContext; now: number; onChanged: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const flagged = new Set(context.flags.map((f) => f.ruleId));
  const rules = context.rules
    .filter((r) => (r.comesUp || r.isNew) && !flagged.has(r.id))
    .sort((a, b) => Number(b.comesUp) - Number(a.comesUp));
  if (!context.flags.length && !rules.length && !context.petProblem) return null;

  return (
    <section aria-label="Rules for this chat" className="max-h-48 shrink-0 space-y-2 [@media(max-height:850px)]:max-h-36 overflow-y-auto border-b border-[var(--cc-line)] px-5 py-3">
      {context.flags.map((flag) => (
        <div key={flag.id} className="flex gap-3 rounded-xl bg-[var(--cc-rose)] px-4 py-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cc-hot)]" aria-hidden="true" />
          <div className="min-w-0">
            <strong>Our reply goes against a rule: {flag.ruleTitle}</strong>
            <p title={flag.reason} className="[@media(max-height:850px)]:line-clamp-1">{flag.reason}</p>
            <FlagButtons flag={flag} onChanged={onChanged} />
          </div>
        </div>
      ))}
      {context.petProblem ? (
        <div className="flex gap-3 rounded-xl bg-[var(--cc-rose)] px-4 py-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cc-hot)]" aria-hidden="true" />
          <p>
            <strong>The guest brings a pet, but {context.home?.name} does not take pets.</strong> No team rule allows it for
            these dates.
          </p>
        </div>
      ) : null}
      {rules.map((rule) => {
        const shown = open === rule.id;
        return (
          <div key={rule.id} className={cn('rounded-xl', rule.comesUp ? 'bg-[var(--cc-sun)]' : 'bg-[var(--cc-sky)]')}>
            <button
              type="button"
              aria-expanded={shown}
              onClick={() => setOpen(shown ? null : rule.id)}
              className={cn('flex w-full items-center gap-3 px-4 text-left', rule.comesUp ? 'py-2.5' : 'py-1.5 text-sm')}
            >
              <BookOpenCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <strong>{rule.title}</strong>
                {rule.isNew ? <span className="ml-2 text-sm">changed {elapsed(rule.changedAt, now)} ago</span> : null}
              </span>
              <ChevronDown className={cn('h-4 w-4 shrink-0', shown && 'rotate-180')} aria-hidden="true" />
            </button>
            {shown ? <p className="whitespace-pre-wrap px-4 pb-3 pl-12">{rule.body}</p> : null}
          </div>
        );
      })}
    </section>
  );
}
