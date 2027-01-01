'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Empty, primaryButton, quietButton } from '@/components/dashboard/ui';
import { useIsDemo } from '@/hooks/useIsDemo';
import { homeHighlights } from '@/components/inbox/details-pane';
import { Picker } from '@/components/inbox/picker';
import { CopyButton } from '@/components/ops/ui';
import { findByText, findNearby, hasMapsKey, mapsLink, miles, type FoundPlace, type LatLng } from '@/lib/google-maps';
import type { MapHome, NearbyKind } from '@/lib/homes-api';
import { cn } from '@/lib/utils';

const KINDS: { label: string; search: string; types: string[]; sheet?: NearbyKind }[] = [
  { label: 'Restaurants', search: 'restaurants', types: ['restaurant'], sheet: 'restaurants' },
  { label: 'Cafés', search: 'cafes', types: ['cafe', 'coffee_shop'] },
  { label: 'Groceries', search: 'grocery stores', types: ['supermarket', 'grocery_store'], sheet: 'groceries' },
  { label: 'Hospitals', search: 'hospitals', types: ['hospital'], sheet: 'hospitals' },
  { label: 'Pharmacies', search: 'pharmacies', types: ['pharmacy', 'drugstore'], sheet: 'pharmacies' },
  { label: 'Gas stations', search: 'gas stations', types: ['gas_station'] },
  { label: 'Things to do', search: 'attractions', types: ['tourist_attraction', 'museum', 'park'], sheet: 'attractions' },
];
const WITHIN = [
  { value: '0.5', label: 'Half a mile' },
  { value: '1', label: '1 mile' },
  { value: '3', label: '3 miles' },
  { value: '10', label: '10 miles' },
];
const RATING = [
  { value: '4', label: '4 stars and up' },
  { value: '4.5', label: '4.5 stars and up' },
];

const away = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} mi`;

export function HomePanel({
  home,
  others,
  places,
  onPlaces,
  onBack,
  onSelect,
}: {
  home: MapHome;
  others: MapHome[];
  places: FoundPlace[];
  onPlaces: (places: FoundPlace[]) => void;
  onBack: () => void;
  onSelect: (key: string) => void;
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number] | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [within, setWithin] = useState('3');
  const [rating, setRating] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const canSearch = !!useIsDemo() || hasMapsKey;
  const at: LatLng | null = home.lat !== null && home.lng !== null ? { lat: home.lat, lng: home.lng } : null;

  const search = async (next: (typeof KINDS)[number] | string, radius = within) => {
    setKind(typeof next === 'string' ? null : next);
    setAsked(typeof next === 'string' ? next : next.search);
    onPlaces([]);
    if (!at || !canSearch) return;
    setState('busy');
    try {
      const meters = Number(radius) * 1609;
      const found =
        typeof next === 'string'
          ? await findByText(next, { center: at, radius: meters })
          : await findNearby(next.types, at, meters);
      // A text search may answer with places outside the circle.
      onPlaces(
        found
          .filter((p) => miles(at, p) <= Number(radius))
          .sort((a, b) => miles(at, a) - miles(at, b)),
      );
      setState('idle');
    } catch {
      setState('failed');
    }
  };

  const shown = places.filter((p) => !rating.length || (p.rating ?? 0) >= Number(rating[0]));
  const written = kind?.sheet ? home.nearby[kind.sheet] : [];
  const near = at
    ? others
        .flatMap((o) => (o.key !== home.key && o.lat !== null && o.lng !== null ? [{ o, d: miles(at, { lat: o.lat, lng: o.lng }) }] : []))
        .filter(({ d }) => d <= 25)
        .sort((a, b) => a.d - b.d)
        .slice(0, 5)
    : [];
  const chip = 'rounded-full border px-4 py-2 hover:bg-[var(--cc-sky)]';
  const useSheet = !canSearch || state === 'failed';

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
      <button type="button" onClick={onBack} className="sticky top-0 flex w-full items-center gap-2 bg-[var(--cc-card)] py-4 font-semibold">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All homes
      </button>
      <h2 className="text-xl font-bold">{home.name}</h2>
      {home.address ? <p className="text-sm text-[var(--cc-mute)]">{home.address}</p> : null}
      <ul className="my-3 flex flex-wrap gap-1.5">
        {homeHighlights(home).map((h) => (
          <li key={h} className="rounded-full bg-[var(--cc-sky)] px-3 py-1 text-sm">{h}</li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
        {at ? (
          <a href={`https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
            Open in Google Maps
          </a>
        ) : null}
        <Link href={`/property-sheet/${home.id}`} className="underline underline-offset-4">Full sheet</Link>
      </p>

      <h3 className="mt-6 mb-2 font-bold">What is nearby</h3>
      {!at ? <Empty>This home has no place on the map. Add its address in your booking system.</Empty> : null}
      {at ? (
        <>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button
                key={k.label}
                type="button"
                aria-pressed={kind === k}
                onClick={() => void search(k)}
                className={cn(chip, kind === k ? 'border-[var(--cc-teal)] bg-[var(--cc-sky)] font-semibold' : 'border-[var(--cc-line)]')}
              >
                {k.label}
              </button>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void search(text.trim());
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Something else nearby"
              placeholder="Something else, such as vet or gym"
              className="h-11 min-w-0 flex-1 rounded-full border border-[var(--cc-line)] bg-transparent px-4 placeholder:text-[var(--cc-mute)]"
            />
            <button type="submit" disabled={!text.trim()} className={cn(primaryButton, 'shrink-0')}>Search</button>
          </form>
          {canSearch ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Picker
                label="Within"
                any={null}
                choices={WITHIN}
                selected={[within]}
                onChange={([value]) => {
                  setWithin(value);
                  if (kind ?? asked) void search(kind ?? asked ?? '', value);
                }}
              />
              <Picker label="Rating" choices={RATING} selected={rating} onChange={setRating} />
            </div>
          ) : null}
        </>
      ) : null}

      {at && asked ? (
        <div aria-live="polite" className="mt-4">
          {state === 'busy' ? <Empty>Searching…</Empty> : null}
          {useSheet && state !== 'busy' ? (
            <div className="rounded-xl bg-[var(--cc-sun)] px-4 py-3">
              <p>
                {canSearch
                  ? 'Google did not answer this search.'
                  : 'Results from Google show here once a Google Maps key is added.'}
              </p>
              <a href={mapsLink(asked, at)} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 font-semibold underline underline-offset-4">
                See {asked} near {home.name} in Google Maps
              </a>
            </div>
          ) : null}
          {useSheet && written.length ? (
            <>
              <h4 className="mt-4 font-semibold">From the sheet of this home</h4>
              <ul>
                {written.map((p) => (
                  <li key={p.name} className="flex justify-between gap-3 border-b border-[var(--cc-line)] py-2.5">
                    <a href={mapsLink(p.name, at)} target="_blank" rel="noreferrer" className="hover:underline">{p.name}</a>
                    {p.minutes ? <span className="shrink-0 text-[var(--cc-mute)]">{p.minutes} min drive</span> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {!useSheet && state === 'idle' ? (
            shown.length ? (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm text-[var(--cc-mute)]">{shown.length} found, closest first</span>
                  <CopyButton label="Copy list" text={shown.map((p) => `${p.name} (${away(miles(at, p))}) ${p.link}`).join('\n')} />
                </div>
                <ol>
                  {shown.map((p) => (
                    <li key={p.id} className="flex gap-3 border-t border-[var(--cc-line)] py-2.5">
                      <span className="w-5 shrink-0 font-bold text-[var(--cc-mute)]">{places.indexOf(p) + 1}</span>
                      <div className="min-w-0 flex-1">
                        <a href={p.link} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{p.name}</a>
                        {p.address ? <p className="text-sm text-[var(--cc-mute)]">{p.address}</p> : null}
                        {p.rating ? <p className="text-sm">{p.rating.toFixed(1)} stars, {p.ratings.toLocaleString('en-US')} ratings</p> : null}
                      </div>
                      <span className="shrink-0 text-sm text-[var(--cc-mute)]">{away(miles(at, p))}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <Empty>Nothing found. Try a larger distance or a lower rating.</Empty>
            )
          ) : null}
        </div>
      ) : null}

      {near.length ? (
        <>
          <h3 className="mt-6 mb-1 font-bold">Our other homes close by</h3>
          <ul>
            {near.map(({ o, d }) => (
              <li key={o.key} className="flex items-center justify-between gap-3 border-t border-[var(--cc-line)] py-2.5">
                <button type="button" onClick={() => onSelect(o.key)} className="font-semibold hover:underline">{o.name}</button>
                <span className="text-sm text-[var(--cc-mute)]">
                  {[o.sleeps ? `sleeps ${o.sleeps}` : '', o.free === false ? 'not free' : o.free ? 'free' : '', away(d)].filter(Boolean).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <button type="button" onClick={onBack} className={cn(quietButton, 'mt-6')}>Back to all homes</button>
    </div>
  );
}
