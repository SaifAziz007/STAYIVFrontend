import { Calendar, Users } from 'lucide-react';

const day = (value?: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;
};

/** Dates and guests of a stay. Entries added by hand may have neither. */
export function StayLine({ from, to, guests }: { from?: string | null; to?: string | null; guests?: number | null }) {
  const dates = [day(from), day(to)].filter(Boolean).join(' - ');
  return (
    <>
      {dates ? (
        <div className="flex items-center gap-1">
          <Calendar className="h-4 w-4" />
          <span>{dates}</span>
        </div>
      ) : null}
      {guests ? (
        <div className="flex items-center gap-1">
          <Users className="h-4 w-4" />
          <span>
            {guests} {guests === 1 ? 'guest' : 'guests'}
          </span>
        </div>
      ) : null}
    </>
  );
}
