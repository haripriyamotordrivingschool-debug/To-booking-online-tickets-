import { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Film, Loader2, MapPin, Search, Star, X } from 'lucide-react';
import {
  POSTER_SRC,
  type MovieItem,
  type TheaterPlace,
} from '../lib/types';

interface UnifiedSearchBarProps {
  movies: MovieItem[];
  value: string;
  onChange: (value: string) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onSelectTheater: (theater: TheaterPlace) => void;
  variant?: 'header' | 'mobile';
  placeholder?: string;
}

interface PlaceSuggestion {
  id: string;
  mainText: string;
  secondaryText: string;
  placePrediction: google.maps.places.PlacePrediction;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return /quota|resource_exhausted|over_query_limit|429/i.test(text);
}

export function UnifiedSearchBar({
  movies,
  value,
  onChange,
  onSelectMovie,
  onSelectTheater,
  variant = 'header',
  placeholder = 'Search movies or theaters (e.g. Mysaa, RC Puram Asian Cinemart)…',
}: UnifiedSearchBarProps) {
  const placesLib = useMapsLibrary('places');
  const [open, setOpen] = useState(false);
  const [theaterResults, setTheaterResults] = useState<PlaceSuggestion[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastQueryRef = useRef<string>('');

  const trimmed = value.trim();

  // Instant matching movies from catalog
  const matchedMovies = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (!q) return [];
    return movies
      .filter(
        (movie) =>
          movie.title.toLowerCase().includes(q) ||
          (movie.teluguTitle ?? '').toLowerCase().includes(q) ||
          movie.genre.toLowerCase().includes(q) ||
          (movie.cast ?? '').toLowerCase().includes(q) ||
          movie.languages.some((l) => l.toLowerCase().includes(q)),
      )
      .slice(0, 5);
  }, [movies, trimmed]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  // Debounced live Google Maps Places API (New) search for theaters & cinemas anywhere
  useEffect(() => {
    if (
      !open ||
      trimmed.length < 2 ||
      !placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions ||
      !placesLib?.AutocompleteSessionToken
    ) {
      setTheaterResults([]);
      setSearchingPlaces(false);
      return;
    }

    if (lastQueryRef.current === trimmed) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchingPlaces(true);
      setPlaceError(null);

      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
      } catch {
        setSearchingPlaces(false);
        setPlaceError('Theater search is still loading. Try again in a moment.');
        return;
      }

      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          lastQueryRef.current = trimmed;
          const items: PlaceSuggestion[] = [];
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
          setTheaterResults(items.slice(0, 6));
        })
        .catch((err) => {
          if (cancelled) return;
          lastQueryRef.current = trimmed;
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setPlaceError('Theater search unavailable due to Maps quota limits.');
          } else {
            setPlaceError('Could not load theaters right now.');
          }
          setTheaterResults([]);
        })
        .finally(() => {
          if (!cancelled) {
            setSearchingPlaces(false);
          }
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, trimmed, placesLib]);

  const handlePickTheater = async (item: PlaceSuggestion) => {
    setPickingId(item.id);
    setPlaceError(null);
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'googleMapsURI'],
      });
      const loc = place.location;
      if (!loc) {
        setPlaceError('Could not load location details for this place.');
        return;
      }
      const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
      const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setPlaceError('Invalid coordinates returned for this theater.');
        return;
      }

      sessionTokenRef.current = null;
      lastQueryRef.current = '';

      const theater: TheaterPlace = {
        id: place.id || item.id,
        name: place.displayName || item.mainText || 'Cinema',
        address: place.formattedAddress || item.secondaryText || '',
        location: { lat, lng },
        rating: typeof place.rating === 'number' ? place.rating : null,
        googleMapsUri: place.googleMapsURI ?? null,
        distanceKm: null,
      };

      setOpen(false);
      onChange('');
      setTheaterResults([]);
      onSelectTheater(theater);
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setPlaceError('Could not open that theater. Please try another result.');
    } finally {
      setPickingId(null);
    }
  };

  const showDropdown = open && trimmed.length >= 1;
  const isHeader = variant === 'header';

  return (
    <div ref={containerRef} className="relative w-full">
      <Search
        className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${
          isHeader ? 'text-slate-400' : 'text-slate-400'
        }`}
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        aria-label={isHeader ? 'Search movies or theaters' : 'Search movies or theaters on mobile'}
        className={
          isHeader
            ? 'w-full rounded-lg border border-white/10 bg-white/10 pl-9 pr-8 py-1.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:bg-white/15 focus:outline-none'
            : 'w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none'
        }
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setTheaterResults([]);
            lastQueryRef.current = '';
          }}
          aria-label="Clear search"
          className={`absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 cursor-pointer ${
            isHeader
              ? 'text-slate-400 hover:text-white'
              : 'text-slate-400 hover:text-slate-800'
          }`}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl divide-y divide-slate-100"
        >
          {/* Matching Movies */}
          {matchedMovies.length > 0 && (
            <div className="p-2">
              <p className="flex items-center gap-1.5 px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Film className="h-3 w-3 text-rose-600" aria-hidden="true" />
                <span>Movies</span>
              </p>
              <div className="space-y-0.5">
                {matchedMovies.map((movie) => (
                  <button
                    key={movie.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelectMovie(movie);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <img
                      src={POSTER_SRC[movie.posterKey]}
                      alt=""
                      className="h-10 w-7 shrink-0 rounded object-cover bg-slate-900"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {movie.title}{' '}
                        {movie.teluguTitle && (
                          <span className="font-medium text-slate-500">
                            {movie.teluguTitle}
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {movie.genre} · {movie.languages.join(', ')}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-slate-700">
                      <Star className="h-2.5 w-2.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                      {movie.rating}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Real Theaters & Cinemas from Google Maps */}
          <div className="p-2">
            <p className="flex items-center gap-1.5 px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <MapPin className="h-3 w-3 text-rose-600" aria-hidden="true" />
              <span>Theatres & Cinemas (Google Maps)</span>
            </p>

            {trimmed.length < 2 && (
              <p className="px-2 py-1.5 text-[11px] text-slate-500">
                Type 2+ letters to search theaters like <strong className="text-slate-700">RC Puram Asian Cinemart</strong>.
              </p>
            )}

            {searchingPlaces && (
              <div className="flex items-center gap-2 px-2 py-2.5 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" aria-hidden="true" />
                <span>Searching real theaters on Google Maps…</span>
              </div>
            )}

            {placeError && (
              <p className="px-2 py-1.5 text-xs text-rose-700">{placeError}</p>
            )}

            {!searchingPlaces && !placeError && trimmed.length >= 2 && theaterResults.length === 0 && (
              <p className="px-2 py-2 text-xs text-slate-500">
                No matching theaters found for "{trimmed}".
              </p>
            )}

            {!searchingPlaces && theaterResults.length > 0 && (
              <div className="space-y-0.5">
                {theaterResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={pickingId === item.id}
                    onClick={() => void handlePickTheater(item)}
                    className="w-full flex items-start gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-rose-50/70 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {pickingId === item.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.mainText}
                      </p>
                      {item.secondaryText && (
                        <p className="text-[10px] text-slate-500 truncate">
                          {item.secondaryText}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 self-center rounded bg-rose-600 px-2 py-0.5 text-[9px] font-bold text-white">
                      Shows
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
