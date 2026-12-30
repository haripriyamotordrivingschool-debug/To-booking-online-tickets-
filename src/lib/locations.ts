import type { TheaterPlace } from './types';

/**
 * Curated popular city/hub search labels only.
 * Coordinates and nearby theaters are ALWAYS resolved live from Google Maps Platform Places API (New).
 */
export const POPULAR_CITIES = [
  'Hyderabad',
  'Vijayawada',
  'Visakhapatnam',
  'Warangal',
  'Tirupati',
  'Guntur',
  'Rajahmundry',
  'Bengaluru',
  'Chennai',
  'Mumbai',
  'New Delhi',
  'Pune',
] as const;

export const THEATER_RADIUS_OPTIONS = [
  { label: '15 km', meters: 15000 },
  { label: '30 km', meters: 30000 },
  { label: '50 km', meters: 50000 },
] as const;

export const DEFAULT_THEATER_RADIUS_METERS = 30000;

export function filterTheatersByQuery(
  theaters: TheaterPlace[],
  query: string,
): TheaterPlace[] {
  const q = query.trim().toLowerCase();
  if (!q) return theaters;
  return theaters.filter(
    (theater) =>
      theater.name.toLowerCase().includes(q) ||
      theater.address.toLowerCase().includes(q),
  );
}
