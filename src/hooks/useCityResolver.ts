import { useCallback, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { UserLocation } from '../lib/types';

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return /quota|resource_exhausted|over_query_limit|429/i.test(text);
}

interface UseCityResolverResult {
  resolvingCity: string | null;
  cityError: string | null;
  resolveCity: (cityName: string) => Promise<UserLocation | null>;
  clearCityError: () => void;
}

/**
 * Resolves a city/area label live via Google Maps Places API (New)
 * using AutocompleteSuggestion + Place.fetchFields with a session token.
 */
export function useCityResolver(): UseCityResolverResult {
  const placesLib = useMapsLibrary('places');
  const [resolvingCity, setResolvingCity] = useState<string | null>(null);
  const [cityError, setCityError] = useState<string | null>(null);

  const resolveCity = useCallback(
    async (cityName: string): Promise<UserLocation | null> => {
      const trimmed = cityName.trim();
      if (!trimmed) return null;

      if (
        !placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions ||
        !placesLib?.AutocompleteSessionToken
      ) {
        setCityError('Location search is still loading. Please try again in a moment.');
        return null;
      }

      setResolvingCity(trimmed);
      setCityError(null);

      try {
        const sessionToken = new placesLib.AutocompleteSessionToken();
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: `${trimmed}, India`,
          sessionToken,
          includedPrimaryTypes: ['locality', 'administrative_area_level_3'],
        });

        const firstPred = res.suggestions?.[0]?.placePrediction;
        if (!firstPred) {
          setCityError(`Could not find coordinates for "${trimmed}". Try searching manually.`);
          return null;
        }

        const place = firstPred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) {
          setCityError(`Could not determine coordinates for "${trimmed}".`);
          return null;
        }

        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          setCityError(`Invalid location returned for "${trimmed}".`);
          return null;
        }

        return {
          lat,
          lng,
          label: place.displayName || trimmed,
          source: 'search',
        };
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setCityError('Unable to resolve city right now due to Maps quota limits.');
        } else {
          setCityError(`Could not load "${trimmed}". Please try another city or GPS.`);
        }
        return null;
      } finally {
        setResolvingCity(null);
      }
    },
    [placesLib],
  );

  const clearCityError = useCallback(() => setCityError(null), []);

  return { resolvingCity, cityError, resolveCity, clearCityError };
}
