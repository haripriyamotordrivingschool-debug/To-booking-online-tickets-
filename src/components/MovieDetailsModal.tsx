import { Clock, Film, Music, Star, Users, X } from 'lucide-react';
import { formatRuntime } from '../lib/booking';
import { formatInr } from '../lib/payment';
import { POSTER_SRC, type MovieItem } from '../lib/types';

interface MovieDetailsModalProps {
  movie: MovieItem | null;
  onClose: () => void;
  onBook: (movie: MovieItem) => void;
}

export function MovieDetailsModal({ movie, onClose, onBook }: MovieDetailsModalProps) {
  if (!movie) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="movie-details-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close movie details"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/70 text-white hover:bg-slate-900 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col sm:flex-row">
          <div className="relative sm:w-56 shrink-0 bg-slate-900">
            <img
              src={POSTER_SRC[movie.posterKey] ?? POSTER_SRC.deccan_epic}
              alt={`${movie.title} poster`}
              className="h-64 sm:h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-3 text-white">
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <Star className="h-4 w-4 fill-rose-500 text-rose-500" aria-hidden="true" />
                <span>{movie.rating}</span>
              </div>
              {movie.votesLabel && (
                <p className="text-[11px] text-slate-300">{movie.votesLabel}</p>
              )}
            </div>
          </div>

          <div className="flex-1 p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="space-y-1 pr-6">
              <span className="inline-block rounded bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-700">
                {movie.releaseLabel}
              </span>
              <h2
                id="movie-details-title"
                className="text-2xl font-extrabold text-slate-900 tracking-tight"
              >
                {movie.title}
              </h2>
              {movie.teluguTitle && (
                <p className="text-sm font-medium text-slate-600">{movie.teluguTitle}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
              <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-bold">
                {movie.certification}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {formatRuntime(movie.runtimeMinutes)}
              </span>
              <span>· {movie.genre}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {movie.languages.map((lang) => (
                <span
                  key={lang}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                >
                  {lang}
                </span>
              ))}
              {movie.formats.map((fmt) => (
                <span
                  key={fmt}
                  className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800"
                >
                  {fmt}
                </span>
              ))}
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                About the Movie
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">{movie.synopsis}</p>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
              <p className="flex items-start gap-2">
                <Film className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-slate-900">Director:</strong> {movie.director}
                </span>
              </p>
              {movie.cast && (
                <p className="flex items-start gap-2">
                  <Users className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-slate-900">Cast:</strong> {movie.cast}
                  </span>
                </p>
              )}
              {movie.music && (
                <p className="flex items-start gap-2">
                  <Music className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-slate-900">Music:</strong> {movie.music}
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Tickets from</p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatInr(movie.basePriceInr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBook(movie);
                }}
                className="rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                Book Tickets
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
