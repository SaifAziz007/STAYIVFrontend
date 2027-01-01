import { authApi } from '@/lib/auth';
import { samplePlaces, sampleTown } from '@/lib/sample-places';

/** The few parts of the Google Maps JavaScript API the map page uses. */
export interface LatLng {
  lat: number;
  lng: number;
}
export interface GoogleMap {
  setCenter(at: LatLng): void;
  setZoom(zoom: number): void;
  getZoom(): number | undefined;
  panTo(at: LatLng): void;
  fitBounds(bounds: GoogleBounds, padding?: number): void;
  addListener(event: string, handler: () => void): { remove(): void };
}
export interface GoogleBounds {
  extend(at: LatLng): GoogleBounds;
}
export interface GoogleMarker {
  setMap(map: GoogleMap | null): void;
  addListener(event: string, handler: () => void): void;
}
interface GooglePlace {
  id: string;
  displayName?: string | null;
  formattedAddress?: string | null;
  location?: { lat(): number; lng(): number } | null;
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsURI?: string | null;
}
interface PlaceSearch {
  searchNearby(request: object): Promise<{ places: GooglePlace[] }>;
  searchByText(request: object): Promise<{ places: GooglePlace[] }>;
}
export interface GoogleMaps {
  Map: new (element: HTMLElement, options: object) => GoogleMap;
  Marker: new (options: object) => GoogleMarker;
  LatLngBounds: new () => GoogleBounds;
  Point: new (x: number, y: number) => object;
  SymbolPath: { CIRCLE: number };
  importLibrary(name: string): Promise<{ Place: PlaceSearch }>;
}

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();

/** Searching places needs a key. */
export const hasMapsKey = !!KEY;
/** Without a key Google still draws a marked test map, which is fine on a developer's computer. */
export const canShowMap = hasMapsKey || process.env.NODE_ENV === 'development';

let loading: Promise<GoogleMaps> | null = null;

export function loadGoogleMaps(): Promise<GoogleMaps> {
  loading ??= new Promise<GoogleMaps>((resolve, reject) => {
    const host = window as unknown as { google?: { maps: GoogleMaps }; stayivMapsReady?: () => void };
    host.stayivMapsReady = () => (host.google ? resolve(host.google.maps) : reject(new Error('Google Maps did not start')));
    const script = document.createElement('script');
    const query = new URLSearchParams({ v: 'weekly', loading: 'async', libraries: 'places', callback: 'stayivMapsReady' });
    if (KEY) query.set('key', KEY);
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('Google Maps could not be reached'));
    };
    document.head.append(script);
  });
  return loading;
}

export interface FoundPlace extends LatLng {
  id: string;
  name: string;
  address: string | null;
  rating: number | null;
  ratings: number;
  link: string;
}

const FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'googleMapsURI'];

function read(places: GooglePlace[]): FoundPlace[] {
  return places.flatMap((p) =>
    p.location && p.displayName
      ? [
          {
            id: p.id,
            name: p.displayName,
            address: p.formattedAddress ?? null,
            rating: p.rating ?? null,
            ratings: p.userRatingCount ?? 0,
            lat: p.location.lat(),
            lng: p.location.lng(),
            link: p.googleMapsURI ?? mapsLink(p.displayName, { lat: p.location.lat(), lng: p.location.lng() }),
          },
        ]
      : [],
  );
}

const places = async () => (await (await loadGoogleMaps()).importLibrary('places')).Place;

/** The demo workspace has sample places, so its search works without a key. */
const samples = () => !hasMapsKey && !!authApi.getUser()?.isDemo;

export async function findNearby(types: string[], center: LatLng, radius: number): Promise<FoundPlace[]> {
  if (samples()) return samplePlaces(types[0], center);
  const found = await (
    await places()
  ).searchNearby({
    fields: FIELDS,
    locationRestriction: { center, radius },
    includedPrimaryTypes: types,
    maxResultCount: 20,
  });
  return read(found.places);
}

export async function findByText(textQuery: string, near?: { center: LatLng; radius: number }): Promise<FoundPlace[]> {
  if (samples()) return near ? samplePlaces(textQuery, near.center) : sampleTown(textQuery);
  const found = await (
    await places()
  ).searchByText({
    fields: FIELDS,
    textQuery,
    maxResultCount: near ? 20 : 1,
    ...(near ? { locationBias: near } : {}),
  });
  return read(found.places);
}

/** Opens a search in Google Maps itself. Needs no key. */
export function mapsLink(text: string, near?: LatLng): string {
  const query = near ? `${text} near ${near.lat},${near.lng}` : text;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Miles in a straight line. */
export function miles(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 7917.5 * Math.asin(Math.sqrt(h));
}
