import { formatInr } from '../lib/payment';
import type { ShowtimeSlot } from '../lib/types';

interface ShowtimeSlotButtonProps {
  slot: ShowtimeSlot;
  compact?: boolean;
  popoverPlacement?: 'top' | 'bottom';
  onSelect: () => void;
}

export function ShowtimeSlotButton({
  slot,
  compact = false,
  popoverPlacement = 'top',
  onSelect,
}: ShowtimeSlotButtonProps) {
  const statusBorder =
    slot.availability === 'limited'
      ? 'border-rose-300 text-rose-700 hover:bg-rose-600 hover:text-white hover:border-rose-600'
      : slot.availability === 'fast'
      ? 'border-amber-400 text-amber-800 hover:bg-amber-500 hover:text-white hover:border-amber-500'
      : 'border-emerald-500 text-emerald-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600';

  const statusLabel =
    slot.availability === 'limited'
      ? 'Almost full'
      : slot.availability === 'fast'
      ? 'Fast filling'
      : 'Available';

  const statusTextColor =
    slot.availability === 'limited'
      ? 'text-rose-600'
      : slot.availability === 'fast'
      ? 'text-amber-600'
      : 'text-emerald-600';

  const isBottom = popoverPlacement === 'bottom';

  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        onClick={onSelect}
        aria-label={`${slot.timeLabel}, ${slot.screenLabel}, ${slot.format} ${slot.soundLabel}, ${slot.language}, starting ${formatInr(slot.minPriceInr)}, ${statusLabel}`}
        className={`flex flex-col items-center rounded-lg border bg-white transition-colors cursor-pointer ${
          compact ? 'min-w-[104px] px-2.5 py-1.5' : 'min-w-[116px] px-3.5 py-2'
        } ${statusBorder}`}
      >
        <span className="font-mono text-xs font-bold leading-tight whitespace-nowrap">
          {slot.timeLabel}
        </span>
        <span className="mt-0.5 text-[10px] font-semibold tracking-tight opacity-90 whitespace-nowrap">
          {slot.screenLabel} · {slot.format}
        </span>
        <span className="mt-0.5 text-[9px] font-medium opacity-80 whitespace-nowrap tabular-nums">
          {formatInr(slot.minPriceInr)}+ · {slot.language.slice(0, 3).toUpperCase()}
        </span>
      </button>

      {/* BookMyShow-style hover/focus tier price popover */}
      <div
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute left-1/2 z-40 w-48 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl text-left ${
          isBottom ? 'top-full mt-2' : 'bottom-full mb-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900">
            {slot.screenLabel}
          </span>
          <span className="text-[10px] font-medium text-slate-500 truncate">
            {slot.soundLabel}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div>
            <p className="text-[10px] font-bold text-slate-900 tabular-nums">
              {formatInr(slot.tierPrices.recliner)}
            </p>
            <p className="text-[8px] font-semibold uppercase text-slate-500">Recliner</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-900 tabular-nums">
              {formatInr(slot.tierPrices.gold)}
            </p>
            <p className="text-[8px] font-semibold uppercase text-slate-500">Gold</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-900 tabular-nums">
              {formatInr(slot.tierPrices.silver)}
            </p>
            <p className="text-[8px] font-semibold uppercase text-slate-500">Silver</p>
          </div>
        </div>
        <p className={`mt-1.5 text-center text-[9px] font-bold uppercase tracking-wide ${statusTextColor}`}>
          {statusLabel} · {slot.language}
        </p>
        <span
          aria-hidden="true"
          className={`absolute left-1/2 -translate-x-1/2 border-4 border-transparent ${
            isBottom
              ? 'bottom-full border-b-white'
              : 'top-full border-t-white'
          }`}
        />
      </div>
    </div>
  );
}
