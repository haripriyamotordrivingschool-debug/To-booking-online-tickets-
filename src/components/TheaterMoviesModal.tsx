import { useMemo, useState } from 'react';
import {
  ExternalLink,
  MapPin,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  formatDistanceLabel,
  formatRuntime,
  getShowtimesForTheater,
  getUpcomingShowDates,
} from '../lib/booking';
import { LANGUAGE_FILTERS } from '../lib/movies';
import { formatInr } from '../lib/payment';
import {
  POSTER_SRC,
  type MovieItem,
  type MovieLanguage,
  type ShowDateOption,
  type ShowtimeSlot,
  type TheaterPlace,
} from '../lib/types';
import { ShowtimeSlotButton } from './ShowtimeSlotButton';

interface TheaterMoviesModalProps {
  theater: TheaterPlace | null;
  movies: MovieItem[];
  onClose: () => void;
  onSelectShowtime: (
    movie: MovieItem,
    theater: TheaterPlace,
    showDate: ShowDateOption,
    showtime: ShowtimeSlot,
  ) => void;
}

export function TheaterMoviesModal({
  theater,
  movies,
  onClose,
  onSelectShowtime,
}: TheaterMoviesModalProps) {
  const showDates = useMemo(() => getUpcomingShowDates(6), []);
  const [selectedDate, setSelectedDate] = useState<ShowDateOption>(showDates[0]);
  const [languageFilter, setLanguageFilter] = useState<'All' | MovieLanguage>('All');
  const [query, setQuery] = useState('');

  const filteredMovies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return movies.filter((movie) => {
      const matchesLang =
        languageFilter === 'All' || movie.languages.includes(languageFilter);
      const matchesQ =
        !q ||
        movie.title.toLowerCase().includes(q) ||
        (movie.teluguTitle ?? '').toLowerCase().includes(q) ||
        movie.genre.toLowerCase().includes(q);
      return matchesLang && matchesQ;
    });
  }, [movies, languageFilter, query]);

  if (!theater) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theater-movies-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Theater Header */}
        <div className="flex items-start justify-between gap-4 bg-[#0B0E13] px-5 py-4 text-white">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="theater-movies-title"
                className="text-lg sm:text-xl font-extrabold tracking-tight truncate"
              >
                {theater.name}
              </h2>
              {theater.rating !== null && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {theater.rating.toFixed(1)}
                </span>
              )}
            </div>
            {theater.address && (
              <p className="text-xs text-slate-300 line-clamp-1">{theater.address}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-0.5">
              {theater.distanceKm !== null && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-rose-400" aria-hidden="true" />
                  {formatDistanceLabel(theater.distanceKm)}
                </span>
              )}
              {theater.googleMapsUri && (
                <a
                  href={theater.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-amber-300 hover:text-amber-200"
                >
                  <span>Directions on Google Maps</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close theater movies"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Date Strip + Filters */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {showDates.map((date) => {
              const active = selectedDate.isoDate === date.isoDate;
              return (
                <button
                  key={date.isoDate}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`flex flex-col items-center rounded-xl px-3.5 py-1.5 shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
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

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {LANGUAGE_FILTERS.map((lang) => {
                const active = languageFilter === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter movies…"
                aria-label="Filter movies at this theater"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* All Movies Playing at This Theater */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5 py-2">
          {filteredMovies.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                No movies match your filter
              </p>
              <p className="text-xs text-slate-500">
                Switch language to All or clear the search box.
              </p>
            </div>
          ) : (
            filteredMovies.map((movie, movieIndex) => {
              const slots = getShowtimesForTheater(
                movie,
                theater.id,
                selectedDate.isoDate,
                'All',
              );
              const lowestPrice =
                slots.length > 0
                  ? Math.min(...slots.map((s) => s.minPriceInr))
                  : movie.basePriceInr;

              return (
                <div
                  key={movie.id}
                  className="py-4 flex flex-col sm:flex-row gap-4 sm:items-start"
                >
                  <div className="flex gap-3 sm:w-64 shrink-0">
                    <img
                      src={POSTER_SRC[movie.posterKey]}
                      alt={`${movie.title} poster`}
                      className="h-24 w-16 shrink-0 rounded-lg object-cover shadow-xs bg-slate-900"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-start gap-1.5">
                        <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">
                          {movie.title}
                        </h3>
                        <span className="shrink-0 rounded border border-slate-300 bg-slate-50 px-1 py-0.5 text-[9px] font-bold text-slate-700">
                          {movie.certification}
                        </span>
                      </div>
                      {movie.teluguTitle && (
                        <p className="text-[11px] font-medium text-slate-600 truncate">
                          {movie.teluguTitle}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 truncate">
                        {movie.genre} · {formatRuntime(movie.runtimeMinutes)}
                      </p>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-0.5 font-bold text-slate-900">
                          <Star className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
                          {movie.rating}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-semibold text-slate-700 tabular-nums">
                          From {formatInr(lowestPrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-wrap gap-2 items-start">
                    {slots.map((slot) => (
                      <ShowtimeSlotButton
                        key={slot.id}
                        slot={slot}
                        compact
                        popoverPlacement={movieIndex === 0 ? 'bottom' : 'top'}
                        onSelect={() =>
                          onSelectShowtime(movie, theater, selectedDate, slot)
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Available
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Fast filling
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Almost full
            </span>
          </div>
          <span>Tap any showtime to pick seats & pay</span>
        </div>
      </div>
    </div>
  );
}
