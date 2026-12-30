import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import {
  formatDistanceLabel,
  formatRuntime,
  getShowtimesForTheater,
  getUpcomingShowDates,
} from '../lib/booking';
import {
  POPULAR_CITIES,
  THEATER_RADIUS_OPTIONS,
  filterTheatersByQuery,
} from '../lib/locations';
import {
  POSTER_SRC,
  type MovieItem,
  type ScreenFormat,
  type ShowDateOption,
  type ShowtimeSlot,
  type TheaterPlace,
  type UserLocation,
} from '../lib/types';
import { CinemaMap } from './CinemaMap';
import { ShowtimeSlotButton } from './ShowtimeSlotButton';

interface ShowtimesViewProps {
  movie: MovieItem;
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
  preferredTheaterId?: string | null;
  onRetryTheaters: () => void;
  onUseGps: () => void;
  onOpenLocationPicker: () => void;
  onBack: () => void;
  onSelectShowtime: (
    theater: TheaterPlace,
    showDate: ShowDateOption,
    showtime: ShowtimeSlot,
  ) => void;
}

export function ShowtimesView({
  movie,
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
  preferredTheaterId,
  onRetryTheaters,
  onUseGps,
  onOpenLocationPicker,
  onBack,
  onSelectShowtime,
}: ShowtimesViewProps) {
  const showDates = useMemo(() => getUpcomingShowDates(6), []);
  const [selectedDate, setSelectedDate] = useState<ShowDateOption>(showDates[0]);
  const [formatFilter, setFormatFilter] = useState<'All' | ScreenFormat>('All');
  const [activeTheaterId, setActiveTheaterId] = useState<string | null>(
    preferredTheaterId ?? null,
  );
  const [theaterQuery, setTheaterQuery] = useState('');

  const visibleTheaters = useMemo(
    () => filterTheatersByQuery(theaters, theaterQuery),
    [theaters, theaterQuery],
  );
  const radiusKm = Math.round(radiusMeters / 1000);

  const availableFormats: ('All' | ScreenFormat)[] = ['All', ...movie.formats];

  return (
    <div className="pb-14">
      {/* Movie Header Strip */}
      <section className="bg-[#0B0E13] text-white border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to movies</span>
          </button>

          <div className="flex items-start gap-5">
            <img
              src={POSTER_SRC[movie.posterKey]}
              alt={`${movie.title} poster`}
              className="hidden sm:block h-28 w-20 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
            />
            <div className="space-y-1.5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{movie.title}</h1>
                {movie.teluguTitle && (
                  <p className="text-sm font-medium text-amber-300/90">{movie.teluguTitle}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 text-white font-semibold">
                  <Star className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                  {movie.rating}
                  {movie.votesLabel && (
                    <span className="text-slate-300 font-normal">({movie.votesLabel})</span>
                  )}
                </span>
                <span>·</span>
                <span>{movie.certification}</span>
                <span>·</span>
                <span>{formatRuntime(movie.runtimeMinutes)}</span>
                <span>·</span>
                <span>{movie.genre}</span>
                <span>·</span>
                <span>{movie.languages.join(', ')}</span>
              </div>
              <p className="max-w-2xl text-xs sm:text-sm text-slate-400 leading-relaxed pt-0.5">
                {movie.synopsis}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Date & Format Filter Bar */}
      <div className="sticky top-16 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {showDates.map((date) => {
              const active = selectedDate.isoDate === date.isoDate;
              return (
                <button
                  key={date.isoDate}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`flex flex-col items-center rounded-xl px-3.5 py-2 text-center shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-800 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wide ${
                      active ? 'text-rose-100' : 'text-slate-500'
                    }`}
                  >
                    {date.dayLabel}
                  </span>
                  <span className="text-sm font-bold tabular-nums leading-tight">
                    {date.dateNum}
                  </span>
                  <span
                    className={`text-[10px] ${active ? 'text-rose-100' : 'text-slate-500'}`}
                  >
                    {date.monthLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {availableFormats.map((fmt) => {
              const active = formatFilter === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Location Theaters & Map */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {!userLocation ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h2 className="text-lg font-bold text-slate-900">
                Choose your location to view showtimes
              </h2>
              <p className="text-sm text-slate-500">
                We search Google Maps for real movie theaters near you so you can pick the closest screen.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onUseGps}
                disabled={geoLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                <span>{geoLoading ? 'Detecting location…' : 'Use Live GPS'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenLocationPicker}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Search City / Area / Theater
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 max-w-2xl mx-auto">
              {POPULAR_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  disabled={resolvingCity !== null}
                  onClick={() => onQuickCitySelect(city)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-white cursor-pointer disabled:opacity-60"
                >
                  {resolvingCity === city && (
                    <Loader2 className="h-3 w-3 animate-spin text-rose-600" aria-hidden="true" />
                  )}
                  <span>{city}</span>
                </button>
              ))}
            </div>
            {cityError && (
              <p className="text-xs text-rose-700">{cityError}</p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Theater Showtimes List */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <MapPin className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <span>
                    Cinemas near <strong>{userLocation.label}</strong> ({radiusKm} km)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
                    {THEATER_RADIUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.meters}
                        type="button"
                        onClick={() => onRadiusChange(opt.meters)}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          radiusMeters === opt.meters
                            ? 'bg-rose-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenLocationPicker}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    All Cities
                  </button>
                  <button
                    type="button"
                    onClick={onRetryTheaters}
                    aria-label="Refresh cinemas"
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <RefreshCw className={`h-4 w-4 ${theatersLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {theaters.length > 0 && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={theaterQuery}
                    onChange={(e) => setTheaterQuery(e.target.value)}
                    placeholder="Filter theaters in this location…"
                    aria-label="Filter theaters in this location"
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              )}

              {theatersLoading && (
                <div className="rounded-xl border border-slate-200 bg-white py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
                  <span>Loading real nearby theaters from Google Maps…</span>
                </div>
              )}

              {!theatersLoading && theatersError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
                  <p className="text-sm text-rose-800">{theatersError}</p>
                  <button
                    type="button"
                    onClick={onRetryTheaters}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Retry search
                  </button>
                </div>
              )}

              {!theatersLoading && !theatersError && visibleTheaters.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-2">
                  <p className="text-base font-bold text-slate-900">
                    {theaters.length > 0
                      ? `No theaters match "${theaterQuery}"`
                      : `No movie theaters found near ${userLocation.label}`}
                  </p>
                  <p className="text-sm text-slate-500">
                    {theaters.length > 0
                      ? 'Clear the filter to see all loaded theaters.'
                      : 'Try expanding the radius to 50 km or picking another city.'}
                  </p>
                </div>
              )}

              {!theatersLoading &&
                !theatersError &&
                visibleTheaters.map((theater, idx) => {
                  const slots = getShowtimesForTheater(
                    movie,
                    theater.id,
                    selectedDate.isoDate,
                    formatFilter,
                  );
                  const isHighlighted = activeTheaterId === theater.id;

                  return (
                    <article
                      key={theater.id}
                      onMouseEnter={() => setActiveTheaterId(theater.id)}
                      className={`rounded-xl border bg-white p-5 transition-all space-y-4 ${
                        isHighlighted
                          ? 'border-rose-400 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <h2 className="text-base font-bold text-slate-900">{theater.name}</h2>
                            {theater.address && (
                              <p className="mt-0.5 text-xs text-slate-500">{theater.address}</p>
                            )}
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              {theater.distanceKm !== null && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                  {formatDistanceLabel(theater.distanceKm)}
                                </span>
                              )}
                            {theater.rating !== null && (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                                {theater.rating.toFixed(1)}
                              </span>
                            )}
                            {theater.googleMapsUri && (
                              <a
                                href={theater.googleMapsUri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-rose-600"
                              >
                                <span>Directions</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {slots.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No {formatFilter} shows scheduled for this date. Switch format to All.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2.5">
                          {slots.map((slot) => (
                            <ShowtimeSlotButton
                              key={slot.id}
                              slot={slot}
                              onSelect={() => onSelectShowtime(theater, selectedDate, slot)}
                            />
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
            </div>

            {/* Sticky Map */}
            <aside className="lg:col-span-5 lg:sticky lg:top-36 space-y-3">
              <CinemaMap
                userLocation={userLocation}
                theaters={visibleTheaters}
                selectedTheaterId={activeTheaterId}
                onSelectTheater={(theater) => setActiveTheaterId(theater.id)}
                heightClass="h-[380px] lg:h-[460px]"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Fast filling
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    Almost full
                  </span>
                </div>
                <span className="tabular-nums">Hover showtime for tier prices</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
