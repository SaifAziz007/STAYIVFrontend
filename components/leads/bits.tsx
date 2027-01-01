import { ExternalLink } from 'lucide-react';
import type { Sign } from '@/lib/leads-api';
import { cn } from '@/lib/utils';

export const textLink = 'font-semibold underline underline-offset-4 disabled:opacity-60';

export function Fit({ score, className }: { score: number; className?: string }) {
  const words = score >= 70 ? 'Strong fit' : score >= 40 ? 'Possible fit' : 'Weak fit';
  return (
    <span
      title={`${words}, ${score} of 100`}
      className={cn(
        'inline-flex items-baseline gap-1.5 rounded-full px-3 py-1 text-sm whitespace-nowrap',
        score >= 70 ? 'bg-[var(--cc-sky)] font-semibold' : score >= 40 ? 'bg-[var(--cc-sun)]' : 'bg-[var(--cc-rose)]',
        className,
      )}
    >
      {words} <strong className="tabular-nums">{score}</strong>
    </span>
  );
}

/** Name of the site a claim comes from, opening the page itself. */
export function Source({ url }: { url: string | null }) {
  if (!url || !/^https?:\/\//.test(url)) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex items-center gap-1 text-sm text-[var(--cc-mute)] underline underline-offset-4 hover:text-[var(--cc-ink)]"
    >
      {new URL(url).hostname.replace(/^www\./, '')}
      <ExternalLink className="h-3 w-3 shrink-0" aria-label="opens in a new tab" />
    </a>
  );
}

export function Signs({ signs }: { signs: Sign[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {signs.map((s, i) => (
        <li key={i}>
          {s.text} <Source url={s.sourceUrl} />
        </li>
      ))}
    </ul>
  );
}
