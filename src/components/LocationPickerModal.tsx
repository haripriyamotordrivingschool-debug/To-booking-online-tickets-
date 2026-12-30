import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useCityResolver } from '../hooks/useCityResolver';
import { POPULAR_CITIES } from '../lib/locations';
import type { UserLocation } from '../lib/types';

interface LocationPickerModalProps {
  open: boolean;
  currentLocation: UserLocation | null;
  geoLoading: boolean;
  geoError: string | null;
  onUseGps: () => void;
  onSelectLocation: (location: UserLocation) => void;
  onClose: () => void;
}

interface SuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  placePrediction: google.maps.places.PlacePrediction;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return /quota|resource_exhausted|over_query_limit|429/i.test(text);
}

export function LocationPickerModal({
  open,
  currentLocation,
  geoLoading,
  geoError,
  onUseGps,
  onSelectLocation,
  onClose,
}: LocationPickerModalProps) {
  const placesLib = useMapsLibrary('places');
  const { resolvingCity, cityError, resolveCity, clearCityError } = useCityResolver();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedQueryRef = useRef<string>('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSuggestions([]);
      setSearchError(null);
      clearCityError();
      sessionTokenRef.current = null;
      lastFetchedQueryRef.current = '';
    }
  }, [open, clearCityError]);

  const handleQuickCity = async (cityName: string) => {
    setSearchError(null);
    const resolved = await resolveCity(cityName);
    if (resolved) {
      onSelectLocation(resolved);
      onClose();
    }
  };

  const trimmed = query.trim();

  useEffect(() => {
    if (
      !open ||
      !placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions ||
      !placesLib?.AutocompleteSessionToken ||
      trimmed.length < 2
    ) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    if (lastFetchedQueryRef.current === trimmed) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearching(true);
      setSearchError(null);

      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
      } catch {
        setSearching(false);
        setSearchError('Location search is temporarily unavailable. Please try GPS or retry.');
        return;
      }

      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          lastFetchedQueryRef.current = trimmed;
          const items: SuggestionItem[] = [];
          for (const suggestion of res.suggestions ?? []) {
            const pred = suggestion.placePrediction;
            if (!pred) continue;
            items.push({
              id: pred.placeId,
              mainText: pred.mainText?.text ?? pred.text?.text ?? '',
              secondaryText: pred.secondaryText?.text ?? '',
              placePrediction: pred,
            });
          }
          setSuggestions(items);
        })
        .catch((err) => {
          if (cancelled) return;
          lastFetchedQueryRef.current = trimmed;
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setSearchError('Search is temporarily unavailable due to Maps quota limits.');
          } else {
            setSearchError('Could not load location suggestions. Try again.');
          }
          setSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) {
            setSearching(false);
          }
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, placesLib, trimmed]);

  async function handlePickSuggestion(item: SuggestionItem) {
    setPickingId(item.id);
    setSearchError(null);
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      const loc = place.location;
      if (!loc) {
        setSearchError('Could not determine coordinates for that place.');
        return;
      }
      const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
      const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
      sessionTokenRef.current = null;
      onSelectLocation({
        lat,
        lng,
        label: place.displayName || item.mainText || place.formattedAddress || 'Selected area',
        source: 'search',
      });
      onClose();
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setSearchError('Could not select that location. Please try another.');
    } finally {
      setPickingId(null);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-picker-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="location-picker-title" className="text-base font-bold text-slate-900">
            Select your location
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <button
            type="button"
            onClick={onUseGps}
            disabled={geoLoading}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {geoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{geoLoading ? 'Detecting live location…' : 'Use my live GPS location'}</span>
          </button>

          {geoError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {geoError}
            </p>
          )}

          {currentLocation && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-rose-600 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Current: <strong className="text-slate-900">{currentLocation.label}</strong>
              </span>
            </div>
          )}

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any city, area, pincode, or theater…"
              aria-label="Search city, area, or theater"
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {(searchError || cityError) && (
            <p className="text-xs text-rose-700">{searchError ?? cityError}</p>
          )}

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white empty:hidden">
            {searching && (
              <div className="flex items-center gap-2 px-4 py-3 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Searching places…
              </div>
            )}

            {!searching &&
              suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={pickingId === item.id}
                  onClick={() => void handlePickSuggestion(item)}
                  className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.mainText}</p>
                    {item.secondaryText && (
                      <p className="text-xs text-slate-500 truncate">{item.secondaryText}</p>
                    )}
                  </div>
                </button>
              ))}

            {!searching && trimmed.length >= 2 && suggestions.length === 0 && !searchError && (
              <div className="px-4 py-3 text-xs text-slate-500">
                No matching places found for "{trimmed}".
              </div>
            )}
          </div>

          {/* Popular Cities across India — coordinates resolved live via Google Maps */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Popular Cities & Cinema Hubs
            </p>
            <div className="grid grid-cols-3 gap-2">
              {POPULAR_CITIES.map((city) => {
                const isResolving = resolvingCity === city;
                const isCurrent =
                  currentLocation?.label.toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    disabled={resolvingCity !== null}
                    onClick={() => void handleQuickCity(city)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                      isCurrent
                        ? 'border-rose-600 bg-rose-50 text-rose-700'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-white'
                    }`}
                  >
                    {isResolving && (
                      <Loader2 className="h-3 w-3 animate-spin text-rose-600 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{city}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
