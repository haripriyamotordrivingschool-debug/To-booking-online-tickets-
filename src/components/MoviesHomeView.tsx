import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { formatDistanceLabel } from '../lib/booking';
import {
  POPULAR_CITIES,
  THEATER_RADIUS_OPTIONS,
  filterTheatersByQuery,
} from '../lib/locations';
import { LANGUAGE_FILTERS } from '../lib/movies';
import { formatInr } from '../lib/payment';
import {
  POSTER_SRC,
  type MovieItem,
  type MovieLanguage,
  type ShowDateOption,
  type ShowtimeSlot,
  type TheaterPlace,
  type UserLocation,
} from '../lib/types';
import { CinemaMap } from './CinemaMap';
import { MovieDetailsModal } from './MovieDetailsModal';
import { TheaterMoviesModal } from './TheaterMoviesModal';
import { UnifiedSearchBar } from './UnifiedSearchBar';

interface MoviesHomeViewProps {
  movies: MovieItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  userLocation: UserLocation | null;
  theaters: TheaterPlace[];
  theatersLoading: boolean;
  theatersError: string | null;
  radiusMeters: number;
  onRadiusChange: (meters: number) => void;
  resolvingCity: string | null;
  cityError: string | null;
  onQuickCitySelect: (cityName: string) => void;
  geoLoading: boolean;
  onRetryTheaters: () => void;
  onOpenLocationPicker: () => void;
  onUseGps: () => void;
  onSelectMovie: (movie: MovieItem, preferredTheater?: TheaterPlace) => void;
  onSelectSearchedTheater: (theater: TheaterPlace) => void;
  onBookFromTheater: (
    movie: MovieItem,
    theater: TheaterPlace,
    showDate: ShowDateOption,
    showtime: ShowtimeSlot,
  ) => void;
  onQuickPay: () => void;
}

export function MoviesHomeView({
  movies,
  searchQuery,
  onSearchChange,
  userLocation,
  theaters,
  theatersLoading,
  theatersError,
  radiusMeters,
  onRadiusChange,
  resolvingCity,
  cityError,
  onQuickCitySelect,
  geoLoading,
  onRetryTheaters,
  onOpenLocationPicker,
  onUseGps,
  onSelectMovie,
  onSelectSearchedTheater,
  onBookFromTheater,
  onQuickPay,
}: MoviesHomeViewProps) {
  const [selectedLanguage, setSelectedLanguage] = useState<'All' | MovieLanguage>('Telugu');
  const [highlightedTheaterId, setHighlightedTheaterId] = useState<string | null>(null);
  const [spotlightId, setSpotlightId] = useState<string>(() => movies[0]?.id ?? 'mysaa');
  const [detailsMovie, setDetailsMovie] = useState<MovieItem | null>(null);
  const [theaterForMovies, setTheaterForMovies] = useState<TheaterPlace | null>(null);
  const [theaterQuery, setTheaterQuery] = useState('');

  const visibleTheaters = useMemo(
    () => filterTheatersByQuery(theaters, theaterQuery),
    [theaters, theaterQuery],
  );
  const radiusKm = Math.round(radiusMeters / 1000);

  const spotlightOptions = movies.slice(0, 3);
  const spotlight =
    spotlightOptions.find((m) => m.id === spotlightId) ?? movies[0];

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies.filter((movie) => {
      const matchesLanguage =
        selectedLanguage === 'All' || movie.languages.includes(selectedLanguage);
      const matchesQuery =
        !q ||
        movie.title.toLowerCase().includes(q) ||
        (movie.teluguTitle ?? '').toLowerCase().includes(q) ||
        movie.genre.toLowerCase().includes(q) ||
        movie.languages.some((l) => l.toLowerCase().includes(q));
      return matchesLanguage && matchesQuery;
    });
  }, [movies, searchQuery, selectedLanguage]);

  return (
    <div className="space-y-5 pb-10 pt-3 sm:pt-4">
      {/* Slim Featured Spotlight Strip (Mysaa / Dhada / Rayala Simham) */}
      {spotlight && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#0B0E13] px-3.5 py-2.5 text-white shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDetailsMovie(spotlight)}
                className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md ring-1 ring-white/20 cursor-pointer"
              >
                <img
                  src={POSTER_SRC[spotlight.posterKey]}
                  alt={`${spotlight.title} featured poster`}
                  className="h-full w-full object-cover"
                />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    {spotlight.releaseLabel}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-300">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {spotlight.rating}
                  </span>
                  {spotlight.votesLabel && (
                    <span className="hidden sm:inline text-[11px] text-slate-400">
                      · {spotlight.votesLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-2 min-w-0 mt-0.5">
                  <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                    {spotlight.title}
                  </h2>
                  {spotlight.teluguTitle && (
                    <span className="text-xs font-semibold text-amber-300 shrink-0">
                      {spotlight.teluguTitle}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1">
                {spotlightOptions.map((opt) => {
                  const active = opt.id === spotlight.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSpotlightId(opt.id)}
                      className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-slate-300 hover:bg-white/20'
                      }`}
                    >
                      {opt.title}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setDetailsMovie(spotlight)}
                aria-label={`Details for ${spotlight.title}`}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Details</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMovie(spotlight)}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Book Now
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Compact BookMyShow-style 5-Column Poster Grid (All 10 Telugu movies in 2 tight rows) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-3">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
                {selectedLanguage === 'Telugu'
                  ? 'Telugu Movies'
                  : selectedLanguage === 'All'
                  ? 'Now Showing'
                  : `${selectedLanguage} Movies`}
              </h1>
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {userLocation
                  ? `${filteredMovies.length} in ${userLocation.label}`
                  : `${filteredMovies.length} playing`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {LANGUAGE_FILTERS.map((lang) => {
                const active = selectedLanguage === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedLanguage(lang)}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-rose-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Unified Movie + Theater Search */}
          <div className="md:hidden">
            <UnifiedSearchBar
              movies={movies}
              value={searchQuery}
              onChange={onSearchChange}
              onSelectMovie={(movie) => onSelectMovie(movie)}
              onSelectTheater={onSelectSearchedTheater}
              variant="mobile"
              placeholder="Search movies or RC Puram Asian Cinemart…"
            />
          </div>
        </div>

        {filteredMovies.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-900">No movies match your filters</p>
            <p className="text-xs text-slate-500">
              Try switching the language tab or clearing your search.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5">
            {filteredMovies.map((movie) => (
              <article
                key={movie.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-all hover:shadow-md hover:border-slate-300"
              >
                {/* Compact BookMyShow Vertical Poster */}
                <button
                  type="button"
                  onClick={() => onSelectMovie(movie)}
                  className="relative aspect-[3/4] w-full overflow-hidden bg-slate-900 text-left cursor-pointer"
                >
                  <img
                    src={POSTER_SRC[movie.posterKey]}
                    alt={`${movie.title} poster`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-1.5 right-1.5 rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    {movie.certification}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-slate-950/90 px-2 py-1 text-white">
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold whitespace-nowrap">
                      <Star className="h-2.5 w-2.5 fill-rose-500 text-rose-500 shrink-0" aria-hidden="true" />
                      {movie.rating}
                    </span>
                    {movie.votesLabel && (
                      <span className="text-[9px] text-slate-300 truncate">
                        {movie.votesLabel}
                      </span>
                    )}
                  </div>
                </button>

                {/* Tight Card Caption & Action */}
                <div className="flex flex-col gap-1.5 p-2.5 min-w-0">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectMovie(movie)}
                      className="block w-full text-left cursor-pointer"
                    >
                      <h3 className="text-xs font-extrabold text-slate-900 leading-tight group-hover:text-rose-600 transition-colors truncate">
                        {movie.title}
                        {movie.teluguTitle && (
                          <span className="ml-1 font-semibold text-slate-500">
                            {movie.teluguTitle}
                          </span>
                        )}
                      </h3>
                    </button>
                    <p className="mt-0.5 text-[10px] text-slate-500 truncate">
                      {movie.genre} · {movie.formats.join('/')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-0.5 min-w-0">
                      <span className="text-[11px] font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatInr(movie.basePriceInr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailsMovie(movie)}
                        title={`Cast & details for ${movie.title}`}
                        aria-label={`Details for ${movie.title}`}
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <Info className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectMovie(movie)}
                      className="shrink-0 whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700 transition-colors cursor-pointer"
                    >
                      Book
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* All Locations Live Cinemas */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Theatres Across All Locations
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Browse real cinemas in any city from Google Maps, view all movies playing, and book seats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              {THEATER_RADIUS_OPTIONS.map((opt) => {
                const active = radiusMeters === opt.meters;
                return (
                  <button
                    key={opt.meters}
                    type="button"
                    onClick={() => onRadiusChange(opt.meters)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onUseGps}
              disabled={geoLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {geoLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{geoLoading ? 'Locating…' : 'Use GPS'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLocationPicker}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Navigation className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              <span>All Cities</span>
            </button>
          </div>
        </div>

        {/* Always-visible quick city strip for one-tap location switching */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mr-1">
            Cities:
          </span>
          {POPULAR_CITIES.map((city) => {
            const isResolving = resolvingCity === city;
            const isActive =
              userLocation?.label.toLowerCase() === city.toLowerCase();
            return (
              <button
                key={city}
                type="button"
                disabled={resolvingCity !== null}
                onClick={() => onQuickCitySelect(city)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                  isActive
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900'
                }`}
              >
                {isResolving && (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                )}
                <span>{city}</span>
              </button>
            );
          })}
        </div>

        {cityError && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {cityError}
          </p>
        )}

        {!userLocation ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-lg font-bold text-slate-900">Pick a city or use live GPS</h3>
              <p className="text-sm text-slate-500">
                Tap any city above, enable GPS, or search any town worldwide to load real movie theaters on the map and book movies playing there.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onUseGps}
                disabled={geoLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                <span>Detect My Live Location</span>
              </button>
              <button
                type="button"
                onClick={onOpenLocationPicker}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span>Search City / Area / Theater</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <CinemaMap
                userLocation={userLocation}
                theaters={visibleTheaters}
                selectedTheaterId={highlightedTheaterId}
                onSelectTheater={(theater) => {
                  setTheaterForMovies(theater);
                }}
                heightClass="h-[360px] lg:h-[460px]"
              />
            </div>

            <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-100 px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {theatersLoading
                        ? 'Searching cinemas…'
                        : `${visibleTheaters.length} cinemas in ${userLocation.label}`}
                    </p>
                    <p className="text-[11px] text-slate-500">Within {radiusKm} km radius</p>
                  </div>
                  <button
                    type="button"
                    onClick={onRetryTheaters}
                    aria-label="Refresh cinemas"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className={`h-4 w-4 ${theatersLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                {theaters.length > 0 && (
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={theaterQuery}
                      onChange={(e) => setTheaterQuery(e.target.value)}
                      placeholder="Filter theaters by name or area…"
                      aria-label="Filter nearby theaters"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex-1 max-h-[375px] overflow-y-auto divide-y divide-slate-100">
                {theatersLoading && (
                  <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
                    <span>Finding real theaters in {userLocation.label}…</span>
                  </div>
                )}

                {!theatersLoading && theatersError && (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-sm text-rose-700">{theatersError}</p>
                    <button
                      type="button"
                      onClick={onRetryTheaters}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {!theatersLoading && !theatersError && visibleTheaters.length === 0 && (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {theaters.length > 0
                        ? `No cinemas match "${theaterQuery}"`
                        : `No movie theaters found within ${radiusKm} km`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {theaters.length > 0
                        ? 'Clear the theater filter to see all cinemas.'
                        : 'Try expanding the radius to 50 km or selecting another city.'}
                    </p>
                  </div>
                )}

                {!theatersLoading &&
                  !theatersError &&
                  visibleTheaters.map((theater, idx) => (
                    <div
                      key={theater.id}
                      onMouseEnter={() => setHighlightedTheaterId(theater.id)}
                      onFocus={() => setHighlightedTheaterId(theater.id)}
                      className="p-4 hover:bg-slate-50 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 leading-snug">
                              {theater.name}
                            </h3>
                            {theater.address && (
                              <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                                {theater.address}
                              </p>
                            )}
                          </div>
                        </div>
                        {theater.rating !== null && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                            {theater.rating.toFixed(1)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-7">
                        <div className="flex items-center gap-3 text-[11px] text-slate-600">
                          {theater.distanceKm !== null && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-slate-400" aria-hidden="true" />
                              {formatDistanceLabel(theater.distanceKm)}
                            </span>
                          )}
                          {theater.googleMapsUri && (
                            <a
                              href={theater.googleMapsUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-slate-700 hover:text-rose-600"
                            >
                              <span>Directions</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setTheaterForMovies(theater)}
                          className="shrink-0 whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
                        >
                          Movies & Book
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Express Counter Bar */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#0B0E13] px-6 py-5 text-white">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold">Quick Counter Payment</h3>
            <p className="text-sm text-slate-300">
              Already at the box office? Pay instantly via UPI, Card, or Net Banking.
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickPay}
            className="shrink-0 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer tabular-nums"
          >
            Open Payment Mode (₹450)
          </button>
        </div>
      </section>

      <MovieDetailsModal
        movie={detailsMovie}
        onClose={() => setDetailsMovie(null)}
        onBook={(movie) => onSelectMovie(movie)}
      />

      <TheaterMoviesModal
        theater={theaterForMovies}
        movies={movies}
        onClose={() => setTheaterForMovies(null)}
        onSelectShowtime={(movie, theater, showDate, showtime) => {
          setTheaterForMovies(null);
          onBookFromTheater(movie, theater, showDate, showtime);
        }}
      />
    </div>
  );
}
