import { useMemo, useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import {
  CONVENIENCE_FEE_PER_SEAT_INR,
  MAX_SEATS_PER_BOOKING,
  SEATS_PER_ROW,
  SEAT_TIER_CONFIG,
  buildSeatLayout,
  calculateTicketPricing,
  formatSeatTierSummary,
  getOccupiedSeats,
} from '../lib/booking';
import { formatInr } from '../lib/payment';
import type {
  MovieItem,
  SeatDefinition,
  SeatTier,
  ShowDateOption,
  ShowtimeSlot,
  TheaterPlace,
} from '../lib/types';

interface SeatSelectionViewProps {
  movie: MovieItem;
  theater: TheaterPlace;
  showDate: ShowDateOption;
  showtime: ShowtimeSlot;
  previouslyBookedSeatIds: string[];
  initialSelectedSeats: SeatDefinition[];
  feePerSeatInr?: number;
  commissionRatePct?: number;
  onBack: () => void;
  onProceedToPay: (seats: SeatDefinition[]) => void;
}

export function SeatSelectionView({
  movie,
  theater,
  showDate,
  showtime,
  previouslyBookedSeatIds,
  initialSelectedSeats,
  feePerSeatInr = CONVENIENCE_FEE_PER_SEAT_INR,
  commissionRatePct,
  onBack,
  onProceedToPay,
}: SeatSelectionViewProps) {
  const allSeats = useMemo(
    () => buildSeatLayout(showtime.tierPrices),
    [showtime.tierPrices],
  );
  const occupiedSet = useMemo(() => {
    const key = `${movie.id}:${theater.id}:${showDate.isoDate}:${showtime.timeLabel}`;
    return new Set(getOccupiedSeats(key, previouslyBookedSeatIds));
  }, [movie.id, theater.id, showDate.isoDate, showtime.timeLabel, previouslyBookedSeatIds]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialSelectedSeats.map((s) => s.id).filter((id) => !occupiedSet.has(id)),
  );
  const [limitNote, setLimitNote] = useState<string | null>(null);

  const selectedSeats = useMemo(
    () =>
      allSeats
        .filter((s) => selectedIds.includes(s.id))
        .sort((a, b) => a.row.localeCompare(b.row) || a.number - b.number),
    [allSeats, selectedIds],
  );

  const pricing = calculateTicketPricing(selectedSeats, {
    feePerSeatInr,
    commissionRatePct,
  });

  const toggleSeat = (seat: SeatDefinition) => {
    if (occupiedSet.has(seat.id)) return;
    setLimitNote(null);
    setSelectedIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= MAX_SEATS_PER_BOOKING) {
        setLimitNote(`You can select up to ${MAX_SEATS_PER_BOOKING} seats per booking.`);
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const tierOrder: SeatTier[] = ['recliner', 'gold', 'silver'];

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-28">
      {/* Top Booking Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to showtimes"
              className="mt-0.5 rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                {movie.title}{' '}
                <span className="text-xs font-medium text-slate-500">
                  ({movie.certification})
                </span>
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                  <MapPin className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                  {theater.name}
                </span>
                <span>·</span>
                <span>
                  {showDate.dayLabel}, {showDate.dateNum} {showDate.monthLabel}
                </span>
                <span>·</span>
                <span className="font-mono font-semibold text-slate-900">{showtime.timeLabel}</span>
                <span>·</span>
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                  {showtime.screenLabel}
                </span>
                <span className="font-medium text-teal-700">{showtime.soundLabel}</span>
                <span>·</span>
                <span>
                  {showtime.language} {showtime.format}
                </span>
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 sm:text-right">
            Max {MAX_SEATS_PER_BOOKING} seats · ₹{feePerSeatInr}/seat fee + 18% GST
          </div>
        </div>
      </div>

      {/* Seat Map Canvas */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-7">
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-4 w-4 rounded border border-emerald-500 bg-white" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-4 w-4 rounded bg-emerald-600" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-4 w-4 rounded bg-slate-200" />
            Sold
          </span>
        </div>

        {/* Tier Grids */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs space-y-7 overflow-x-auto">
          {tierOrder.map((tier) => {
            const config = SEAT_TIER_CONFIG[tier];
            const tierPriceInr = showtime.tierPrices[tier] ?? config.priceInr;
            return (
              <div key={tier} className="space-y-3 min-w-[440px]">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {config.label} · {showtime.screenLabel}
                  </span>
                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                    {formatInr(tierPriceInr)}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {config.rows.map((rowLabel) => {
                    const rowSeats = allSeats.filter((s) => s.row === rowLabel);
                    const leftSeats = rowSeats.slice(0, SEATS_PER_ROW / 2);
                    const rightSeats = rowSeats.slice(SEATS_PER_ROW / 2);

                    const renderSeat = (seat: SeatDefinition) => {
                      const isOccupied = occupiedSet.has(seat.id);
                      const isSelected = selectedIds.includes(seat.id);
                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={isOccupied}
                          aria-pressed={isSelected}
                          aria-label={`Seat ${seat.id}, ${config.label}, ₹${seat.priceInr}${
                            isOccupied ? ', sold' : isSelected ? ', selected' : ', available'
                          }`}
                          onClick={() => toggleSeat(seat)}
                          className={`h-8 w-8 sm:h-9 sm:w-9 rounded-t-md rounded-b-xs font-mono text-[11px] font-semibold transition-all ${
                            isOccupied
                              ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                              : isSelected
                              ? 'bg-emerald-600 text-white shadow-sm scale-105 cursor-pointer'
                              : 'border border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50 cursor-pointer'
                          }`}
                        >
                          {seat.number}
                        </button>
                      );
                    };

                    return (
                      <div key={rowLabel} className="flex items-center justify-center gap-4">
                        <span className="w-5 font-mono text-xs font-semibold text-slate-400">
                          {rowLabel}
                        </span>
                        <div className="flex items-center gap-1.5">{leftSeats.map(renderSeat)}</div>
                        <div className="w-6 shrink-0" aria-hidden="true" />
                        <div className="flex items-center gap-1.5">{rightSeats.map(renderSeat)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Curved Screen */}
          <div className="pt-6 flex flex-col items-center gap-2 min-w-[440px]">
            <div className="h-2.5 w-3/4 rounded-t-full bg-gradient-to-b from-slate-300 to-slate-100 border-t-2 border-sky-400" />
            <span className="text-[11px] font-medium uppercase tracking-widest text-slate-500">
              All eyes this way please — {showtime.screenLabel} ({showtime.soundLabel})
            </span>
          </div>
        </div>

        {limitNote && (
          <p role="alert" className="text-center text-xs font-semibold text-amber-700">
            {limitNote}
          </p>
        )}
      </div>

      {/* Sticky Bottom Summary & Pay Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            {selectedSeats.length === 0 ? (
              <p className="text-sm font-medium text-slate-600">
                Select your seats to see ticket total
              </p>
            ) : (
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {selectedSeats.length} {selectedSeats.length === 1 ? 'Seat' : 'Seats'}:{' '}
                  <span className="font-mono text-rose-600">
                    {selectedSeats.map((s) => s.id).join(', ')}
                  </span>
                  <span className="ml-2 text-xs font-semibold text-slate-500">
                    ({showtime.screenLabel})
                  </span>
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {formatSeatTierSummary(selectedSeats)} + Fee{' '}
                  {formatInr(pricing.convenienceFeeInr)} ={' '}
                  <strong className="text-slate-900">{formatInr(pricing.totalInr)}</strong>
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedSeats.length === 0}
            onClick={() => onProceedToPay(selectedSeats)}
            className="w-full sm:w-auto rounded-xl bg-rose-600 px-8 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-700 transition-colors disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer tabular-nums"
          >
            {selectedSeats.length > 0
              ? `Proceed to Pay ${formatInr(pricing.totalInr)}`
              : 'Proceed to Pay'}
          </button>
        </div>
      </div>
    </div>
  );
}
