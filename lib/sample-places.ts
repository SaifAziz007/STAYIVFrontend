import type { FoundPlace, LatLng } from '@/lib/google-maps';

/** Places for the map of the demo workspace. They are made up and the same every time. */

const KNOWN: Record<string, [string, number, number]> = {
  miami: ['Miami, FL', 25.7617, -80.1918], 'miami beach': ['Miami Beach, FL', 25.7907, -80.13], austin: ['Austin, TX', 30.2672, -97.7431],
  nashville: ['Nashville, TN', 36.1627, -86.7816], scottsdale: ['Scottsdale, AZ', 33.4942, -111.9261], phoenix: ['Phoenix, AZ', 33.4484, -112.074],
  gatlinburg: ['Gatlinburg, TN', 35.7143, -83.5102], 'pigeon forge': ['Pigeon Forge, TN', 35.7884, -83.5543], knoxville: ['Knoxville, TN', 35.9606, -83.9207],
  'san diego': ['San Diego, CA', 32.7157, -117.1611], 'la jolla': ['La Jolla, CA', 32.8328, -117.2713], 'los angeles': ['Los Angeles, CA', 34.0522, -118.2437],
  'san francisco': ['San Francisco, CA', 37.7749, -122.4194], orlando: ['Orlando, FL', 28.5384, -81.3789], kissimmee: ['Kissimmee, FL', 28.292, -81.4076],
  disney: ['Walt Disney World, FL', 28.3852, -81.5639], tampa: ['Tampa, FL', 27.9506, -82.4572], 'key west': ['Key West, FL', 24.5551, -81.78], destin: ['Destin, FL', 30.3935, -86.4958],
  denver: ['Denver, CO', 39.7392, -104.9903], breckenridge: ['Breckenridge, CO', 39.4817, -106.0384], aspen: ['Aspen, CO', 39.1911, -106.8175], boulder: ['Boulder, CO', 40.015, -105.2705],
  asheville: ['Asheville, NC', 35.5951, -82.5515], charlotte: ['Charlotte, NC', 35.2271, -80.8431], charleston: ['Charleston, SC', 32.7765, -79.9311], savannah: ['Savannah, GA', 32.0809, -81.0912], atlanta: ['Atlanta, GA', 33.749, -84.388],
  tahoe: ['South Lake Tahoe, CA', 38.9399, -119.9772], reno: ['Reno, NV', 39.5296, -119.8138], 'las vegas': ['Las Vegas, NV', 36.1699, -115.1398], sedona: ['Sedona, AZ', 34.8697, -111.761],
  dallas: ['Dallas, TX', 32.7767, -96.797], houston: ['Houston, TX', 29.7604, -95.3698], 'san antonio': ['San Antonio, TX', 29.4241, -98.4936], 'new orleans': ['New Orleans, LA', 29.9511, -90.0715],
  'new york': ['New York, NY', 40.7128, -74.006], boston: ['Boston, MA', 42.3601, -71.0589], chicago: ['Chicago, IL', 41.8781, -87.6298], seattle: ['Seattle, WA', 47.6062, -122.3321], portland: ['Portland, OR', 45.5152, -122.6784],
  washington: ['Washington, DC', 38.9072, -77.0369], philadelphia: ['Philadelphia, PA', 39.9526, -75.1652], 'salt lake city': ['Salt Lake City, UT', 40.7608, -111.891], 'park city': ['Park City, UT', 40.6461, -111.498], memphis: ['Memphis, TN', 35.1495, -90.049],
};

const NAMES: Record<string, string[]> = {
  restaurant: ['Blue Plate Kitchen', 'Corner Table', 'The Copper Pan', 'Luca’s Trattoria', 'Smokehouse 52', 'Green Fork', 'Taqueria Sol', 'Harbor Grill', 'Golden Noodle', 'Old Mill Diner', 'Fig & Olive Room', 'Maple Street Burgers'],
  cafe: ['Daily Grind', 'Sunrise Coffee', 'The Little Cup', 'Birch & Bean', 'Morning Bell', 'Slow Pour', 'Paper Crane Café'],
  supermarket: ['Fresh Basket Market', 'Neighborhood Grocers', 'Harvest Foods', 'Quick Stop Market', 'Green Valley Co-op'],
  hospital: ['Regional Medical Center', 'St. Clare Hospital', 'Community Hospital', 'Urgent Care Center'],
  pharmacy: ['Main Street Pharmacy', 'CareWell Drugs', 'Corner Pharmacy', 'All Night Pharmacy'],
  gas_station: ['Fuel & Go', 'Highway Gas', 'Redline Station', 'Sunset Fuel', 'Crossroads Gas'],
  tourist_attraction: ['Riverside Park', 'City History Museum', 'Lookout Point', 'Botanical Garden', 'Old Town Walk', 'Art Museum', 'Adventure Mini Golf', 'Nature Trail Loop'],
};
const ENDINGS = ['Central', 'on Main', 'East Side', 'Hillside', 'Downtown', 'Parkway'];

function numbers(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

const wait = () => new Promise((done) => setTimeout(done, 500));
const title = (text: string) => text.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** What is around a home, for a kind of place or for any words someone typed. */
export async function samplePlaces(what: string, center: LatLng): Promise<FoundPlace[]> {
  await wait();
  const names = NAMES[what] ?? ENDINGS.map((ending) => `${title(what.trim())} ${ending}`);
  const next = numbers(`${what}|${center.lat}|${center.lng}`);
  const start = Math.floor(next() * names.length);
  return names.map((_, i) => {
    const name = names[(start + i) % names.length];
    // Spread from a short walk to a drive, so the distance filter has an effect.
    const distance = 0.15 + (i / names.length) ** 1.7 * 7 + next() * 0.3;
    const angle = next() * 2 * Math.PI;
    const lat = center.lat + (distance / 69) * Math.cos(angle);
    const lng = center.lng + (distance / (69 * Math.cos((center.lat * Math.PI) / 180))) * Math.sin(angle);
    return {
      id: `sample-${what}-${i}`,
      name,
      address: 'Sample place',
      rating: Math.round((3.6 + next() * 1.3) * 10) / 10,
      ratings: 40 + Math.floor(next() * 2400),
      lat,
      lng,
      link: `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lng.toFixed(5)}`,
    };
  });
}

/** The well-known towns the demo map can look up. */
export async function sampleTown(text: string): Promise<FoundPlace[]> {
  await wait();
  const words = ` ${text.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ')} `;
  const key = Object.keys(KNOWN)
    .filter((k) => words.includes(` ${k} `))
    .sort((a, b) => b.length - a.length)[0];
  if (!key) return [];
  const [name, lat, lng] = KNOWN[key];
  return [{ id: key, name, address: null, rating: null, ratings: 0, lat, lng, link: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` }];
}
