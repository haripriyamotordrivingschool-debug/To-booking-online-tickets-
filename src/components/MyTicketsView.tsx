import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  Printer,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { formatInr, getMethodLabel } from '../lib/payment';
import { downloadTicketPassPng, ticketToPassData } from '../lib/ticketPass';
import { POSTER_SRC, type ConfirmedTicket } from '../lib/types';

interface MyTicketsViewProps {
  tickets: ConfirmedTicket[];
  onBrowseMovies: () => void;
  onViewEarnings?: () => void;
}

export function MyTicketsView({
  tickets,
  onBrowseMovies,
  onViewEarnings,
}: MyTicketsViewProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (ticket: ConfirmedTicket) => {
    setDownloadingId(ticket.bookingId);
    try {
      await downloadTicketPassPng(ticketToPassData(ticket));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Tickets</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Confirmed bookings saved on this device.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onViewEarnings && (
            <button
              type="button"
              onClick={onViewEarnings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Profit</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBrowseMovies}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Book More</span>
          </button>
        </div>
      </div>

      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Ticket className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">No tickets booked yet</h2>
            <p className="text-sm text-slate-500">
              Pick a movie, choose a cinema near your live location, and book your seats.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseMovies}
            className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
          >
            Browse Now Showing
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => (
            <article
              key={ticket.bookingId}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs print:shadow-none print:break-inside-avoid"
            >
              <div className="flex flex-col sm:flex-row">
                <div className="flex gap-4 p-5 flex-1">
                  <img
                    src={POSTER_SRC[ticket.posterKey] ?? POSTER_SRC.deccan_epic}
                    alt={`${ticket.movieTitle} poster`}
                    className="h-32 w-22 shrink-0 rounded-lg object-cover shadow-xs"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 leading-tight">
                          {ticket.movieTitle}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {ticket.language} · {ticket.format} · {ticket.certification}
                        </p>
                      </div>
                      <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Confirmed
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-xs text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-slate-900">{ticket.theaterName}</p>
                        {ticket.theaterAddress && (
                          <p className="text-slate-500">{ticket.theaterAddress}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                      {ticket.screenLabel && (
                        <span className="inline-flex items-center rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                          {ticket.screenLabel}
                          {ticket.soundLabel ? ` · ${ticket.soundLabel}` : ''}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <strong>
                          {ticket.showDateLabel} · {ticket.showTimeLabel}
                        </strong>
                      </span>
                      <span>
                        Seats:{' '}
                        <strong className="font-mono text-slate-900">
                          {ticket.seatIds.join(', ')}
                        </strong>
                        {ticket.seatTierSummary && (
                          <span className="ml-1 text-slate-500">
                            ({ticket.seatTierSummary})
                          </span>
                        )}
                      </span>
                    </div>

                    {(ticket.snackSummary || ticket.promoCode) && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {ticket.snackSummary && (
                          <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 font-medium text-amber-900">
                            {ticket.snackSummary}
                          </span>
                        )}
                        {ticket.promoCode && (ticket.discountInr ?? 0) > 0 && (
                          <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                            {ticket.promoCode} (−{formatInr(ticket.discountInr ?? 0)})
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 print:hidden">
                      {ticket.theaterMapsUri && (
                        <a
                          href={ticket.theaterMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                        >
                          <span>Directions</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDownload(ticket)}
                        disabled={downloadingId === ticket.bookingId}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                      >
                        {downloadingId === ticket.bookingId ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="h-3 w-3 text-rose-600" aria-hidden="true" />
                        )}
                        <span>Download Pass</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <Printer className="h-3 w-3 text-slate-700" aria-hidden="true" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="sm:w-48 border-t sm:border-t-0 sm:border-l border-dashed border-slate-300 bg-slate-50 p-5 flex sm:flex-col justify-between items-center sm:items-end gap-2 text-right">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Booking ID</p>
                    <p className="font-mono text-xs font-bold text-slate-900">
                      {ticket.referenceId}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      Paid via {getMethodLabel(ticket.paymentMethod)}
                    </p>
                    <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                      {formatInr(ticket.totalAmountInr)}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
