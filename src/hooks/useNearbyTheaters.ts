import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { TheaterPlace, UserLocation } from '../lib/types';
import { haversineDistanceKm } from '../lib/booking';

interface UseNearbyTheatersResult {
  theaters: TheaterPlace[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string; status?: number | string } | null)?.code;
  const status = (err as { status?: number | string } | null)?.status;
  return (
    status === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT' ||
    code === 'RESOURCE_EXHAUSTED' ||
    code === 'OVER_QUERY_LIMIT' ||
    /quota|resource_exhausted|over_query_limit|429/i.test(text)
  );
}

export function useNearbyTheaters(
  userLocation: UserLocation | null,
  radiusMeters = 30000,
): UseNearbyTheatersResult {
  const placesLib = useMapsLibrary('places');
  const [theaters, setTheaters] = useState<TheaterPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const inFlightRef = useRef<{ key: string; promise: Promise<TheaterPlace[]> } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const lat = userLocation?.lat ?? null;
  const lng = userLocation?.lng ?? null;

  useEffect(() => {
    if (
      !placesLib?.Place?.searchNearby ||
      !placesLib?.SearchNearbyRankPreference ||
      lat === null ||
      lng === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      setTheaters([]);
      setLoading(false);
      setError(null);
      return;
    }

    const requestKey = `${lat.toFixed(4)}:${lng.toFixed(4)}:${radiusMeters}:${retryTick}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const runSearch = async (): Promise<TheaterPlace[]> => {
      const { Place, SearchNearbyRankPreference } = placesLib;
      const response = await Place.searchNearby({
        fields: ['id', 'displayName', 'location', 'formattedAddress', 'rating', 'googleMapsURI'],
        locationRestriction: {
          center: { lat, lng },
          radius: radiusMeters,
        },
        includedPrimaryTypes: ['movie_theater'],
        maxResultCount: 20,
        rankPreference: SearchNearbyRankPreference.DISTANCE,
      });

      const found: TheaterPlace[] = [];
      for (const place of response.places ?? []) {
        const loc = place.location;
        if (!loc || !place.id) continue;
        const point = {
          lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
          lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
        };
        if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue;

        found.push({
          id: place.id,
          name: place.displayName ?? 'Cinema',
          address: place.formattedAddress ?? '',
          location: point,
          rating: typeof place.rating === 'number' ? place.rating : null,
          googleMapsUri: place.googleMapsURI ?? null,
          distanceKm: haversineDistanceKm({ lat, lng }, point),
        });
      }

      found.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      return found;
    };

    const existing = inFlightRef.current;
    const promise =
      existing && existing.key === requestKey ? existing.promise : runSearch();

    if (!existing || existing.key !== requestKey) {
      inFlightRef.current = { key: requestKey, promise };
    }

    promise
      .then((results) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        setTheaters(results);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Unable to search nearby theaters right now due to Maps quota limits.');
        } else {
          setError('Unable to load nearby theaters for this location. Try another area or retry.');
        }
        setTheaters([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, lat, lng, radiusMeters, retryTick]);

  const retry = () => {
    lastFetchedKeyRef.current = null;
    setRetryTick((n) => n + 1);
  };

  return { theaters, loading, error, retry };
}
