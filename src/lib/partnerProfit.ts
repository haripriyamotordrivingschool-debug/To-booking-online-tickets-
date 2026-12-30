import {
  CONVENIENCE_FEE_PER_SEAT_INR,
  FEE_GST_RATE,
  PARTNER_COMMISSION_RATE_PCT,
} from './booking';
import type { ConfirmedTicket } from './types';

export interface PartnerSettings {
  commissionRatePct: number;
  feePerSeatInr: number;
  payoutUpiId?: string;
}

export const DEFAULT_PARTNER_SETTINGS: PartnerSettings = {
  commissionRatePct: PARTNER_COMMISSION_RATE_PCT,
  feePerSeatInr: CONVENIENCE_FEE_PER_SEAT_INR,
  payoutUpiId: '',
};

export const COMMISSION_RATE_PRESETS = [5, 8, 10, 12, 15] as const;
export const FEE_PER_SEAT_PRESETS = [20, 25, 30, 40] as const;

const SETTINGS_STORAGE_KEY = 'movie_pay_partner_settings_v1';

export function clampPartnerSettings(raw: Partial<PartnerSettings>): PartnerSettings {
  const rate =
    typeof raw.commissionRatePct === 'number' && Number.isFinite(raw.commissionRatePct)
      ? Math.max(0, Math.min(25, Math.round(raw.commissionRatePct)))
      : DEFAULT_PARTNER_SETTINGS.commissionRatePct;
  const fee =
    typeof raw.feePerSeatInr === 'number' && Number.isFinite(raw.feePerSeatInr)
      ? Math.max(0, Math.min(100, Math.round(raw.feePerSeatInr)))
      : DEFAULT_PARTNER_SETTINGS.feePerSeatInr;

  const payoutUpiId =
    typeof raw.payoutUpiId === 'string' ? raw.payoutUpiId.trim().slice(0, 80) : '';

  return {
    commissionRatePct: rate,
    feePerSeatInr: fee,
    payoutUpiId,
  };
}

export function loadPartnerSettings(): PartnerSettings {
  if (typeof window === 'undefined') return DEFAULT_PARTNER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PARTNER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PartnerSettings>;
    return clampPartnerSettings(parsed);
  } catch {
    return DEFAULT_PARTNER_SETTINGS;
  }
}

export function savePartnerSettings(settings: PartnerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(clampPartnerSettings(settings)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface BookingProfitRow {
  bookingId: string;
  referenceId: string;
  movieTitle: string;
  theaterName: string;
  screenLabel?: string;
  showDateLabel: string;
  showTimeLabel: string;
  seatCount: number;
  seatIds: string[];
  ticketSubtotalInr: number;
  convenienceFeeInr: number;
  baseHandlingFeeInr: number;
  gstOnFeeInr: number;
  commissionInr: number;
  yourProfitInr: number;
  theatreShareInr: number;
  totalAmountInr: number;
  paymentDetail: string;
}

export function calculateTicketProfitBreakdown(
  ticket: ConfirmedTicket,
  settings: PartnerSettings,
): BookingProfitRow {
  const safeSettings = clampPartnerSettings(settings);
  const ticketSubtotalInr = Math.max(0, Math.round(ticket.ticketSubtotalInr));
  const convenienceFeeInr = Math.max(0, Math.round(ticket.convenienceFeeInr));
  const baseHandlingFeeInr = Math.round(convenienceFeeInr / (1 + FEE_GST_RATE));
  const gstOnFeeInr = Math.max(0, convenienceFeeInr - baseHandlingFeeInr);
  const commissionInr = Math.round(
    (ticketSubtotalInr * safeSettings.commissionRatePct) / 100,
  );
  const yourProfitInr = commissionInr + baseHandlingFeeInr;
  const theatreShareInr = Math.max(0, ticketSubtotalInr - commissionInr);

  return {
    bookingId: ticket.bookingId,
    referenceId: ticket.referenceId,
    movieTitle: ticket.movieTitle,
    theaterName: ticket.theaterName,
    screenLabel: ticket.screenLabel,
    showDateLabel: ticket.showDateLabel,
    showTimeLabel: ticket.showTimeLabel,
    seatCount: ticket.seatIds.length,
    seatIds: ticket.seatIds,
    ticketSubtotalInr,
    convenienceFeeInr,
    baseHandlingFeeInr,
    gstOnFeeInr,
    commissionInr,
    yourProfitInr,
    theatreShareInr,
    totalAmountInr: Math.max(0, Math.round(ticket.totalAmountInr)),
    paymentDetail: ticket.paymentDetail,
  };
}

export interface SingleTicketProfit {
  label: string;
  ticketPriceInr: number;
  commissionInr: number;
  baseFeeInr: number;
  gstOnFeeInr: number;
  customerPaysInr: number;
  yourProfitInr: number;
  theatreShareInr: number;
}

export function getSingleTicketProfitBreakdown(
  label: string,
  ticketPriceInr: number,
  settings: PartnerSettings,
): SingleTicketProfit {
  const safe = clampPartnerSettings(settings);
  const safePrice = Math.max(0, Math.round(ticketPriceInr));
  const baseFeeInr = safe.feePerSeatInr;
  const gstOnFeeInr = Math.round(baseFeeInr * FEE_GST_RATE);
  const commissionInr = Math.round((safePrice * safe.commissionRatePct) / 100);
  return {
    label,
    ticketPriceInr: safePrice,
    commissionInr,
    baseFeeInr,
    gstOnFeeInr,
    customerPaysInr: safePrice + baseFeeInr + gstOnFeeInr,
    yourProfitInr: commissionInr + baseFeeInr,
    theatreShareInr: Math.max(0, safePrice - commissionInr),
  };
}

export interface PartnerEarningsSummary {
  bookingCount: number;
  totalSeats: number;
  totalGrossInr: number;
  totalTicketSalesInr: number;
  totalBaseFeeInr: number;
  totalGstOnFeeInr: number;
  totalCommissionInr: number;
  totalYourProfitInr: number;
  totalTheatreShareInr: number;
  avgProfitPerTicketInr: number;
  effectiveMarginPct: number;
  rows: BookingProfitRow[];
}

export function summarizePartnerEarnings(
  tickets: ConfirmedTicket[],
  settings: PartnerSettings,
): PartnerEarningsSummary {
  const rows = tickets.map((t) => calculateTicketProfitBreakdown(t, settings));

  const totals = rows.reduce(
    (acc, row) => ({
      totalSeats: acc.totalSeats + row.seatCount,
      totalGrossInr: acc.totalGrossInr + row.totalAmountInr,
      totalTicketSalesInr: acc.totalTicketSalesInr + row.ticketSubtotalInr,
      totalBaseFeeInr: acc.totalBaseFeeInr + row.baseHandlingFeeInr,
      totalGstOnFeeInr: acc.totalGstOnFeeInr + row.gstOnFeeInr,
      totalCommissionInr: acc.totalCommissionInr + row.commissionInr,
      totalYourProfitInr: acc.totalYourProfitInr + row.yourProfitInr,
      totalTheatreShareInr: acc.totalTheatreShareInr + row.theatreShareInr,
    }),
    {
      totalSeats: 0,
      totalGrossInr: 0,
      totalTicketSalesInr: 0,
      totalBaseFeeInr: 0,
      totalGstOnFeeInr: 0,
      totalCommissionInr: 0,
      totalYourProfitInr: 0,
      totalTheatreShareInr: 0,
    },
  );

  const effectiveMarginPct =
    totals.totalTicketSalesInr > 0
      ? Math.round((totals.totalYourProfitInr / totals.totalTicketSalesInr) * 1000) / 10
      : 0;

  const avgProfitPerTicketInr =
    totals.totalSeats > 0
      ? Math.round(totals.totalYourProfitInr / totals.totalSeats)
      : 0;

  return {
    bookingCount: rows.length,
    ...totals,
    avgProfitPerTicketInr,
    effectiveMarginPct,
    rows,
  };
}
