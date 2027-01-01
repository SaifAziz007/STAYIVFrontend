'use client';

import { useEffect, useRef, useState } from 'react';
import { DemoMap } from '@/components/map/demo-map';
import { useIsDemo } from '@/hooks/useIsDemo';
import { hasMapsKey, loadGoogleMaps, type FoundPlace, type GoogleMap, type GoogleMaps, type LatLng } from '@/lib/google-maps';

export interface Pin extends LatLng {
  key: string;
  name: string;
}

/** Zoom from which the pins of one town stand far enough apart to carry their names. */
const NAMES_FROM = 11;
const label = 'rounded-full bg-white px-2 py-0.5 shadow';

export interface HomesMapProps {
  homes: Pin[];
  selected: string | null;
  places: FoundPlace[];
  /** A searched place to stand in the middle. */
  center: LatLng | null;
  onSelect: (key: string) => void;
}

/** What to look at: the found places, the chosen home, the searched area, or every home. */
function lookAt({ homes, selected, places, center }: HomesMapProps) {
  const home = homes.find((h) => h.key === selected);
  const points: LatLng[] = places.length ? [...places, ...(home ? [home] : [])] : home ? [home] : center ? [center] : homes;
  return { focus: JSON.stringify(points.map(({ lat, lng }) => ({ lat, lng }))), close: !!home || !!center };
}

export function HomesMap(props: HomesMapProps) {
  const isDemo = useIsDemo();
  const look = lookAt(props);
  if (isDemo === null) return null;
  return isDemo && !hasMapsKey ? <DemoMap {...props} {...look} /> : <GoogleHomesMap {...props} {...look} />;
}

function GoogleHomesMap({ homes, selected, places, focus, close, onSelect }: HomesMapProps & { focus: string; close: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ maps: GoogleMaps; map: GoogleMap } | null>(null);
  const [named, setNamed] = useState(false);
  const [failed, setFailed] = useState(false);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });

  useEffect(() => {
    let gone = false;
    loadGoogleMaps()
      .then((maps) => {
        if (gone || !box.current) return;
        const map = new maps.Map(box.current, {
          center: { lat: 39, lng: -98 },
          zoom: 4,
          mapTypeControl: false,
          streetViewControl: false,
        });
        map.addListener('zoom_changed', () => setNamed((map.getZoom() ?? 0) >= NAMES_FROM));
        setView({ maps, map });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (!view) return;
    const { maps, map } = view;
    const pins = homes.map((home) => {
      const on = home.key === selected;
      const pin = new maps.Marker({
        map,
        position: { lat: home.lat, lng: home.lng },
        title: home.name,
        zIndex: on ? 1000 : 10,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: on ? 11 : 8,
          fillColor: on ? '#c43d26' : '#0b4f5c',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2.5,
          labelOrigin: new maps.Point(0, 2.6),
        },
        label: named || on ? { text: home.name, color: '#10242a', fontSize: '13px', fontWeight: '700', className: label } : undefined,
      });
      pin.addListener('click', () => select.current(home.key));
      return pin;
    });
    return () => pins.forEach((pin) => pin.setMap(null));
  }, [view, homes, selected, named]);

  useEffect(() => {
    if (!view) return;
    const { maps, map } = view;
    const pins = places.map(
      (place, i) =>
        new maps.Marker({
          map,
          position: { lat: place.lat, lng: place.lng },
          title: place.name,
          zIndex: 500,
          icon: { path: maps.SymbolPath.CIRCLE, scale: 10, fillColor: '#ffe49b', fillOpacity: 1, strokeColor: '#10242a', strokeWeight: 1 },
          label: { text: String(i + 1), color: '#10242a', fontSize: '12px', fontWeight: '700' },
        }),
    );
    return () => pins.forEach((pin) => pin.setMap(null));
  }, [view, places]);

  useEffect(() => {
    if (!view) return;
    const points = JSON.parse(focus) as LatLng[];
    if (!points.length) return;
    if (points.length === 1) {
      view.map.setCenter(points[0]);
      view.map.setZoom(close ? 14 : 12);
      return;
    }
    const bounds = new view.maps.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    view.map.fitBounds(bounds, 60);
  }, [view, focus, close]);

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={box} role="application" aria-label="Map of the homes" className="h-full w-full" />
      {failed ? (
        <p role="alert" className="absolute inset-0 flex items-center justify-center bg-[var(--cc-sky)] p-8 text-center">
          Google Maps could not be reached. The list still works.
        </p>
      ) : null}
    </div>
  );
}
