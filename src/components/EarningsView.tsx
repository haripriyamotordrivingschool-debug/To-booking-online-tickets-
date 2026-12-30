import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  Crown,
  Download,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Percent,
  RefreshCw,
  ShieldCheck,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { SEAT_TIER_CONFIG } from '../lib/booking';
import {
  APP_OWNER_EMAIL,
  buildBookingsCsv,
  maskAccountNumber,
  type OwnerBankDetails,
} from '../lib/ownerConfig';
import {
  COMMISSION_RATE_PRESETS,
  FEE_PER_SEAT_PRESETS,
  getSingleTicketProfitBreakdown,
  summarizePartnerEarnings,
  type PartnerSettings,
} from '../lib/partnerProfit';
import { formatInr } from '../lib/payment';
import type { ConfirmedTicket } from '../lib/types';
import { OwnerBankCard } from './OwnerBankCard';

interface EarningsViewProps {
  isOwner: boolean;
  signedInEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  tickets: ConfirmedTicket[];
  bookingsLoading: boolean;
  onRefreshBookings: () => void;
  onTogglePayoutStatus: (bookingId: string, next: 'pending' | 'settled') => Promise<void>;
  settings: PartnerSettings;
  onUpdateSettings: (next: PartnerSettings) => void;
  onSavePricingToCloud: (next: PartnerSettings) => Promise<void>;
  bankDetails: OwnerBankDetails | null;
  bankLoading: boolean;
  onSaveBank: (details: OwnerBankDetails) => Promise<void>;
  onDeleteBank: () => Promise<void>;
  onBrowseMovies: () => void;
}

export function EarningsView({
  isOwner,
  signedInEmail,
  onSignIn,
  onSignOut,
  tickets,
  bookingsLoading,
  onRefreshBookings,
  onTogglePayoutStatus,
  settings,
  onUpdateSettings,
  onSavePricingToCloud,
  bankDetails,
  bankLoading,
  onSaveBank,
  onDeleteBank,
  onBrowseMovies,
}: EarningsViewProps) {
  const [pricingSaveState, setPricingSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  const summary = useMemo(
    () => summarizePartnerEarnings(tickets, settings),
    [tickets, settings],
  );

  const payoutMap = useMemo(() => {
    const map = new Map<string, 'pending' | 'settled'>();
    for (const t of tickets) {
      map.set(t.bookingId, t.payoutStatus === 'settled' ? 'settled' : 'pending');
    }
    return map;
  }, [tickets]);

  const payoutCounts = useMemo(() => {
    let pending = 0;
    let settled = 0;
    let pendingProfitInr = 0;
    for (const row of summary.rows) {
      const status = payoutMap.get(row.bookingId) ?? 'pending';
      if (status === 'settled') {
        settled += 1;
      } else {
        pending += 1;
        pendingProfitInr += row.yourProfitInr;
      }
    }
    return { pending, settled, pendingProfitInr };
  }, [summary.rows, payoutMap]);

  const perTicketTiers = useMemo(
    () => [
      getSingleTicketProfitBreakdown('Silver', SEAT_TIER_CONFIG.silver.priceInr, settings),
      getSingleTicketProfitBreakdown('Gold', SEAT_TIER_CONFIG.gold.priceInr, settings),
      getSingleTicketProfitBreakdown('Recliner', SEAT_TIER_CONFIG.recliner.priceInr, settings),
    ],
    [settings],
  );

  // Strict UI gate: only the verified creator email sees owner tools, commission ledger, or bank details
  if (!isOwner) {
    return (
      <section className="mx-auto max-w-xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-amber-400">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              App Owner Access Only
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Full admin rights, commission settings, booking revenue, and bank payout details are locked exclusively to the creator account ({APP_OWNER_EMAIL}).
            </p>
          </div>

          {signedInEmail && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              Currently signed in as <strong>{signedInEmail}</strong>. Sign in with the creator Google account to continue.
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            {signedInEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out & Switch Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Sign In as App Owner</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBrowseMovies}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Movies</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSavePricing = async () => {
    setPricingSaveState('saving');
    try {
      await onSavePricingToCloud(settings);
      setPricingSaveState('saved');
    } catch {
      setPricingSaveState('error');
    }
  };

  const handleExportCsv = () => {
    const csvRows = summary.rows.map((r) => ({
      ...r,
      payoutStatus: payoutMap.get(r.bookingId) ?? 'pending',
    }));
    const csv = buildBookingsCsv(csvRows, settings.commissionRatePct);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `movie-pay-commission-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleToggleStatus = async (bookingId: string) => {
    const current = payoutMap.get(bookingId) ?? 'pending';
    const next = current === 'settled' ? 'pending' : 'settled';
    setUpdatingBookingId(bookingId);
    try {
      await onTogglePayoutStatus(bookingId, next);
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const payoutDestinationLabel = bankDetails
    ? `${bankDetails.bankName} (${maskAccountNumber(bankDetails.accountNumber)})`
    : settings.payoutUpiId || 'Add your bank account below';

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Verified Creator · Full Rights
            </span>
            <span className="text-xs font-medium text-slate-500">{APP_OWNER_EMAIL}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Owner Commission & Bank Control
          </h1>
          <p className="text-sm text-slate-500">
            Manage live online booking commission, handling fees, all customer bookings, and your private payout bank account.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRefreshBookings}
            disabled={bookingsLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${bookingsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Bookings</span>
          </button>
          <button
            type="button"
            onClick={onBrowseMovies}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Movies</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-600 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2 text-emerald-100 text-xs font-semibold uppercase tracking-wide">
            <span>Your Total Profit</span>
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">
            {formatInr(summary.totalYourProfitInr)}
          </p>
          <p className="mt-1 text-xs text-emerald-100 tabular-nums">
            {summary.totalSeats > 0
              ? `Avg ${formatInr(summary.avgProfitPerTicketInr)} / ticket · ${summary.effectiveMarginPct}% margin`
              : `${settings.commissionRatePct}% comm. + ${formatInr(settings.feePerSeatInr)}/ticket fee`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Ticket Commission</span>
            <Percent className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatInr(summary.totalCommissionInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {settings.commissionRatePct}% of {formatInr(summary.totalTicketSalesInr)} tickets
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Handling Fee Profit</span>
            <BadgeIndianRupee className="h-4 w-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatInr(summary.totalBaseFeeInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Excl. {formatInr(summary.totalGstOnFeeInr)} GST (tax remitted)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Theatre Share</span>
            <Building2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatInr(summary.totalTheatreShareInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {payoutCounts.pending} pending · {payoutCounts.settled} settled
          </p>
        </div>
      </div>

      {/* Private Bank Account & UPI Payout Vault */}
      <OwnerBankCard
        bankDetails={bankDetails}
        loading={bankLoading}
        onSave={onSaveBank}
        onDelete={onDeleteBank}
      />

      {/* Interactive Profit Margin & Fee Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Commission & Fee Settings (Live App)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Only you can edit these rates. Save to publish them across every customer booking.
              </p>
            </div>
            <button
              type="button"
              disabled={pricingSaveState === 'saving'}
              onClick={() => void handleSavePricing()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {pricingSaveState === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : pricingSaveState === 'saved' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : null}
              <span>{pricingSaveState === 'saved' ? 'Published' : 'Publish Rates'}</span>
            </button>
          </div>

          {pricingSaveState === 'error' && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              Could not publish pricing rates to cloud. Check your connection and try again.
            </p>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="commission-rate-slider"
                className="text-sm font-semibold text-slate-800"
              >
                Your Commission (%) on Ticket Price
              </label>
              <span className="rounded-md bg-rose-50 border border-rose-200 px-2.5 py-0.5 font-mono text-sm font-bold text-rose-700 tabular-nums">
                {settings.commissionRatePct}%
              </span>
            </div>
            <input
              id="commission-rate-slider"
              type="range"
              min={0}
              max={25}
              step={1}
              value={settings.commissionRatePct}
              onChange={(e) => {
                setPricingSaveState('idle');
                onUpdateSettings({
                  ...settings,
                  commissionRatePct: Number(e.target.value),
                });
              }}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <div className="flex flex-wrap gap-2">
              {COMMISSION_RATE_PRESETS.map((rate) => {
                const active = settings.commissionRatePct === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => {
                      setPricingSaveState('idle');
                      onUpdateSettings({ ...settings, commissionRatePct: rate });
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {rate}%
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-sm font-semibold text-slate-800">
              Platform Handling Fee per Ticket (excl. 18% GST)
            </p>
            <div className="flex flex-wrap gap-2">
              {FEE_PER_SEAT_PRESETS.map((fee) => {
                const active = settings.feePerSeatInr === fee;
                return (
                  <button
                    key={fee}
                    type="button"
                    onClick={() => {
                      setPricingSaveState('idle');
                      onUpdateSettings({ ...settings, feePerSeatInr: fee });
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-rose-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {formatInr(fee)} / ticket
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Exact Commission Earned on 1 Ticket */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-[#0B0E13] p-5 sm:p-6 text-white flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-block rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Earned Per 1 Ticket Paid
            </span>
            <h2 className="text-lg font-bold tracking-tight">
              Your Commission on 1 Ticket
            </h2>

            <div className="space-y-2.5">
              {perTicketTiers.map((tier) => (
                <div
                  key={tier.label}
                  className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-white">
                      1 {tier.label} Ticket ({formatInr(tier.ticketPriceInr)})
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {formatInr(tier.commissionInr)} ({settings.commissionRatePct}%) + {formatInr(tier.baseFeeInr)} fee · Cust. pays {formatInr(tier.customerPaysInr)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-amber-400 tabular-nums">
                      {formatInr(tier.yourProfitInr)}
                    </p>
                    <p className="text-[10px] text-slate-400 tabular-nums">
                      Theatre: {formatInr(tier.theatreShareInr)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-white/15 pt-3 space-y-1 text-xs text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span>Pending payout to you</span>
              <span className="font-mono font-bold text-emerald-300 tabular-nums">
                {formatInr(payoutCounts.pendingProfitInr)}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Destination: {payoutDestinationLabel}
            </p>
          </div>
        </div>
      </div>

      {/* All Online Bookings Profit Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              All Online Bookings Ledger
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {summary.bookingCount} bookings · {summary.totalSeats} seats · Gross collected {formatInr(summary.totalGrossInr)}
            </p>
          </div>
          {summary.rows.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {summary.rows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Ticket className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                No bookings recorded yet
              </h3>
              <p className="text-sm text-slate-500">
                Every confirmed online ticket booking across users appears here with your commission, handling fee, and payout status.
              </p>
            </div>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              Book a Test Ticket
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Movie & Screen</th>
                  <th className="px-4 py-3 text-right">Ticket Price</th>
                  <th className="px-4 py-3 text-right">Fee (excl. GST)</th>
                  <th className="px-4 py-3 text-right">Comm. ({settings.commissionRatePct}%)</th>
                  <th className="px-4 py-3 text-right">Your Profit</th>
                  <th className="px-4 py-3 text-right">Theatre Share</th>
                  <th className="px-4 py-3 text-right">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.rows.map((row) => {
                  const status = payoutMap.get(row.bookingId) ?? 'pending';
                  const isBusy = updatingBookingId === row.bookingId;
                  return (
                    <tr key={row.bookingId} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="font-mono font-bold text-slate-900">{row.referenceId}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.seatIds.join(', ')} ({row.seatCount})
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top min-w-[180px]">
                        <p className="font-bold text-slate-900">{row.movieTitle}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                          {row.theaterName}
                          {row.screenLabel ? ` · ${row.screenLabel}` : ''} · {row.showTimeLabel}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top text-right font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {formatInr(row.ticketSubtotalInr)}
                      </td>
                      <td className="px-4 py-3 align-top text-right text-slate-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.baseHandlingFeeInr)}
                        <span className="block text-[10px] text-slate-400">
                          +{formatInr(row.gstOnFeeInr)} GST
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.commissionInr)}
                      </td>
                      <td className="px-4 py-3 align-top text-right font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.yourProfitInr)}
                      </td>
                      <td className="px-4 py-3 align-top text-right font-medium text-slate-700 tabular-nums whitespace-nowrap">
                        {formatInr(row.theatreShareInr)}
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleStatus(row.bookingId)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                            status === 'settled'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isBusy ? 'Saving…' : status === 'settled' ? 'Settled' : 'Mark Settled'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Honest Settlement Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Live payout setup notice:</strong> Your bank account details, commission rates, and booking ledger are saved securely for your creator account only. Automatic real-money settlement from customer UPI/card payments straight into your bank account requires linking a live merchant gateway (such as Razorpay Route, Cashfree Easy Split, or Paytm Payment Gateway) with business KYC and theatre agreements.
        </p>
      </div>
    </section>
  );
}
