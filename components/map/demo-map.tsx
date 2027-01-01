'use client';

import { useEffect, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { HomesMapProps } from '@/components/map/google-map';
import type { LatLng } from '@/lib/google-maps';

/** Zoom from which the pins of one town stand far enough apart to carry their names. */
const NAMES_FROM = 11;

const dot = (size: number, color: string, text = '') =>
  `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 1px 4px #0006;color:#10242a;font:700 12px sans-serif">${text}</span>`;

/** The same map for the demo workspace on OpenStreetMap, which needs no key. */
export function DemoMap({ homes, selected, places, focus, close, onSelect }: HomesMapProps & { focus: string; close: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ L: typeof Leaflet; map: Leaflet.Map } | null>(null);
  const [named, setNamed] = useState(false);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });

  useEffect(() => {
    let map: Leaflet.Map | null = null;
    let gone = false;
    void import('leaflet').then((L) => {
      if (gone || !box.current) return;
      const made = L.map(box.current).setView([39, -98], 4);
      map = made;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(made);
      made.on('zoomend', () => setNamed(made.getZoom() >= NAMES_FROM));
      setView({ L, map: made });
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (!view) return;
    const { L, map } = view;
    const pins = homes.map((home) => {
      const on = home.key === selected;
      const size = on ? 24 : 18;
      return L.marker([home.lat, home.lng], {
        icon: L.divIcon({ className: '', html: dot(size, on ? '#c43d26' : '#0b4f5c'), iconSize: [size, size] }),
        title: home.name,
        alt: home.name,
        zIndexOffset: on ? 1000 : 0,
      })
        .bindTooltip(document.createTextNode(home.name) as unknown as HTMLElement, { permanent: named || on, direction: 'bottom', offset: [0, size / 2] })
        .on('click', () => select.current(home.key))
        .addTo(map);
    });
    return () => pins.forEach((pin) => void pin.remove());
  }, [view, homes, selected, named]);

  useEffect(() => {
    if (!view) return;
    const { L, map } = view;
    const pins = places.map((place, i) =>
      L.marker([place.lat, place.lng], {
        icon: L.divIcon({ className: '', html: dot(24, '#ffe49b', String(i + 1)), iconSize: [24, 24] }),
        title: place.name,
        alt: place.name,
        zIndexOffset: 500,
      }).addTo(map),
    );
    return () => pins.forEach((pin) => void pin.remove());
  }, [view, places]);

  useEffect(() => {
    if (!view) return;
    const points = JSON.parse(focus) as LatLng[];
    if (points.length === 1) view.map.setView(points[0], close ? 14 : 12);
    else if (points.length) view.map.fitBounds(points.map((p): [number, number] => [p.lat, p.lng]), { padding: [60, 60] });
  }, [view, focus, close]);

  return <div ref={box} role="application" aria-label="Map of the homes" className="isolate h-full min-h-0 w-full flex-1" />;
}
