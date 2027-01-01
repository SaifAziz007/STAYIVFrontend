'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Empty, plural, primaryButton, quietButton, THEME } from '@/components/dashboard/ui';
import { homeHighlights } from '@/components/inbox/details-pane';
import { Picker, SearchBox } from '@/components/inbox/picker';
import { usePageHeader } from '@/components/layout/page-header-context';
import { HomesMap, type Pin } from '@/components/map/google-map';
import { HomePanel } from '@/components/map/home-panel';
import { useIsDemo } from '@/hooks/useIsDemo';
import { useRestOfWindow } from '@/hooks/useRestOfWindow';
import { localToday } from '@/lib/dashboard-api';
import { canShowMap as googleShows, findByText, hasMapsKey, miles, type FoundPlace, type LatLng } from '@/lib/google-maps';
import { getMapHomes, type MapHome } from '@/lib/homes-api';
import { errorMessage } from '@/lib/ops-api';
import { cn } from '@/lib/utils';

const atLeast = (numbers: number[], word: string) =>
  numbers.map((n) => ({ value: String(n), label: `${n} or more ${word}` }));
const BEDROOMS = atLeast([2, 3, 4, 5, 6], 'bedrooms');
const SLEEPS = atLeast([4, 6, 8, 10, 14], 'guests');
const FEATURES = [
  { value: 'pets', label: 'Pets allowed' },
  { value: 'pool', label: 'Pool' },
  { value: 'hotTub', label: 'Hot tub' },
];
const dateInput = 'h-10 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-4 dark:[color-scheme:dark]';
/** Filters that the address of the page remembers. */
const KEYS = ['search', 'bedrooms', 'sleeps', 'features', 'from', 'to'];

const NO_PLACES: FoundPlace[] = [];

function MapPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const text = params.toString();
  const get = (key: string) => params.get(key) ?? '';
  const [from, to] = [get('from'), get('to')];
  const dates = from && to && to > from ? `${from}|${to}` : '';
  const selected = params.get('home');

  const [loaded, setLoaded] = useState<{ dates: string; homes: MapHome[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [places, setPlaces] = useState<FoundPlace[]>(NO_PLACES);
  const [area, setArea] = useState('');
  const [spot, setSpot] = useState<{ name: string; at: LatLng } | null>(null);
  const [looking, setLooking] = useState(false);
  const [areaError, setAreaError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const isDemo = useIsDemo();
  const canShowMap = googleShows || !!isDemo;
  const canSearch = hasMapsKey || !!isDemo;
  const { ref, height } = useRestOfWindow(520);
  usePageHeader({ title: 'Map', description: 'Where the homes are and what is around them' });

  useEffect(() => {
    let old = false;
    const [start, end] = dates.split('|');
    getMapHomes(start || undefined, end)
      .then((homes) => {
        if (old) return;
        setLoaded({ dates, homes });
        setError(null);
      })
      .catch((e) => !old && setError(errorMessage(e, 'The homes did not load.')));
    return () => {
      old = true;
    };
  }, [dates, attempt]);

  const set = (patch: Record<string, string | string[] | null>) => {
    const next = new URLSearchParams(text);
    for (const [key, value] of Object.entries(patch)) {
      if (value?.length) next.set(key, String(value));
      else next.delete(key);
    }
    router.replace(`/map${next.size ? `?${next}` : ''}`, { scroll: false });
  };
  const select = (key: string | null) => {
    setPlaces(NO_PLACES);
    set({ home: key });
  };

  const homes = loaded?.homes;
  const shown = useMemo(() => {
    const p = new URLSearchParams(text);
    const features = (p.get('features') ?? '').split(',').filter(Boolean) as ('pets' | 'pool' | 'hotTub')[];
    const words = (p.get('search') ?? '').toLowerCase();
    const found = (homes ?? []).filter(
      (h) =>
        `${h.name} ${h.title ?? ''} ${h.address ?? ''}`.toLowerCase().includes(words) &&
        (h.bedrooms ?? 0) >= Number(p.get('bedrooms') ?? 0) &&
        (h.sleeps ?? 0) >= Number(p.get('sleeps') ?? 0) &&
        features.every((f) => h[f] === true) &&
        // Homes whose blocked nights were never read stay, with a note.
        (!dates || h.free !== false),
    );
    if (!spot) return found.map((home) => ({ home, away: null }));
    return found
      .map((home) => ({
        home,
        away: home.lat !== null && home.lng !== null ? miles(spot.at, { lat: home.lat, lng: home.lng }) : null,
      }))
      .sort((a, b) => (a.away ?? Infinity) - (b.away ?? Infinity));
  }, [homes, text, dates, spot]);

  const current = homes?.find((h) => h.key === selected) ?? null;
  const pins = useMemo(() => {
    const list = shown.map((s) => s.home);
    if (current && !list.includes(current)) list.push(current);
    return list.flatMap((h): Pin[] => (h.lat !== null && h.lng !== null ? [{ key: h.key, name: h.name, lat: h.lat, lng: h.lng }] : []));
  }, [shown, current]);
  const unplaced = shown.filter((s) => s.home.lat === null).length;

  const findArea = async () => {
    setLooking(true);
    setAreaError(null);
    try {
      const [place] = await findByText(area.trim());
      if (place) {
        setSpot({ name: place.name, at: { lat: place.lat, lng: place.lng } });
        select(null);
      } else setAreaError(isDemo && !hasMapsKey ? 'The demo only knows larger towns. Try Nashville, Austin or Denver.' : 'Google does not know this place.');
    } catch {
      setAreaError('Google did not answer. Try again.');
    } finally {
      setLooking(false);
    }
  };

  return (
    <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>
      <div className="flex flex-wrap items-center gap-2 pb-4">
        <SearchBox value={get('search')} onChange={(search) => set({ search })} placeholder="Search home or city" className="w-56" />
        <Picker label="Bedrooms" any="Any number" choices={BEDROOMS} selected={get('bedrooms') ? [get('bedrooms')] : []} onChange={(v) => set({ bedrooms: v })} />
        <Picker label="Sleeps" any="Any number" choices={SLEEPS} selected={get('sleeps') ? [get('sleeps')] : []} onChange={(v) => set({ sleeps: v })} />
        <Picker label="Has" any="Anything" multiple choices={FEATURES} selected={get('features').split(',').filter(Boolean)} onChange={(v) => set({ features: v })} />
        <label className="flex items-center gap-2">
          <span className="text-[var(--cc-mute)]">Free from</span>
          <input type="date" value={from} min={localToday()} onChange={(e) => set({ from: e.target.value })} className={dateInput} />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-[var(--cc-mute)]">to</span>
          <input type="date" value={to} min={from || localToday()} onChange={(e) => set({ to: e.target.value })} className={dateInput} />
        </label>
        {KEYS.some((k) => params.get(k)) ? (
          <button type="button" onClick={() => set(Object.fromEntries(KEYS.map((k) => [k, null])))} className="h-10 px-2 font-semibold underline underline-offset-4">
            Clear
          </button>
        ) : null}
        {from && to && !dates ? <p role="alert" className="text-[var(--cc-hot)]">The second date must be later.</p> : null}
      </div>

      <div
        ref={ref}
        style={{ height }}
        className="flex overflow-hidden rounded-2xl border border-[var(--cc-line)] bg-[var(--cc-card)] max-lg:!h-auto max-lg:flex-col-reverse"
      >
        <div className={cn('flex min-h-0 flex-col', canShowMap ? 'w-[24rem] shrink-0 border-r border-[var(--cc-line)] max-lg:w-full max-lg:border-r-0' : 'flex-1')}>
          {current ? (
            <HomePanel key={current.key} home={current} others={homes ?? []} places={places} onPlaces={setPlaces} onBack={() => select(null)} onSelect={select} />
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {canSearch ? (
                <form
                  className="mb-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (area.trim()) void findArea();
                  }}
                >
                  <input
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    aria-label="Find homes near an address or place"
                    placeholder="Near an address or place"
                    className="h-11 min-w-0 flex-1 rounded-full border border-[var(--cc-line)] bg-transparent px-4 placeholder:text-[var(--cc-mute)]"
                  />
                  <button type="submit" disabled={looking || !area.trim()} className={cn(primaryButton, 'shrink-0')}>{looking ? 'Looking…' : 'Find'}</button>
                </form>
              ) : (
                <p className="mb-3 rounded-xl bg-[var(--cc-sun)] px-4 py-3 text-sm">
                  This is Google&apos;s test map. A Google Maps key removes the marks on it, and turns on the search for addresses and places nearby.
                </p>
              )}
              {areaError ? <p role="alert" className="mb-2 text-[var(--cc-hot)]">{areaError}</p> : null}
              {error ? (
                <div role="alert">
                  <p>{error}</p>
                  <button type="button" onClick={() => setAttempt((n) => n + 1)} className={cn(quietButton, 'mt-3')}>Try again</button>
                </div>
              ) : null}
              <p aria-live="polite" className="text-sm text-[var(--cc-mute)]">
                {!homes ? (error ? '' : 'Loading homes…') : plural(shown.length, 'home')}
                {dates && loaded?.dates === dates ? ' free on these dates' : ''}
                {spot ? `, closest to ${spot.name} first` : ''}
                {unplaced ? `. ${unplaced} without a place on the map` : ''}
              </p>
              {spot ? (
                <button type="button" onClick={() => { setSpot(null); setArea(''); }} className="py-1 font-semibold underline underline-offset-4">Forget this place</button>
              ) : null}
              {homes && !shown.length ? <Empty>No home matches. Change or clear the filters.</Empty> : null}
              <ul className="mt-1">
                {shown.map(({ home, away }) => (
                  <li key={home.key} className="border-t border-[var(--cc-line)] first:border-t-0">
                    <button type="button" data-home={home.key} onClick={() => select(home.key)} className="-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-3 text-left hover:bg-[var(--cc-sky)]">
                      <span className="flex justify-between gap-3">
                        <strong>{home.name}</strong>
                        <span className="text-sm text-[var(--cc-mute)]">{away !== null ? `${away.toFixed(1)} mi` : home.city}</span>
                      </span>
                      <span className="block text-sm text-[var(--cc-mute)]">{homeHighlights(home).join(', ')}</span>
                      {dates && home.free === null ? <span className="block text-sm text-[var(--cc-hot)]">No booking, but blocked nights are not known</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {canShowMap ? (
          <div className="flex min-w-0 flex-1 max-lg:h-80 max-lg:flex-none">
            <HomesMap homes={pins} selected={current?.key ?? null} places={places} center={spot?.at ?? null} onSelect={select} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense>
      <MapPageContent />
    </Suspense>
  );
}
