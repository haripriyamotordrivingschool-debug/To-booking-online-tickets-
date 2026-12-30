import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateTicketProfitBreakdown,
  clampPartnerSettings,
  getSingleTicketProfitBreakdown,
  summarizePartnerEarnings,
} from './partnerProfit';
import type { ConfirmedTicket } from './types';

const SAMPLE_TICKET: ConfirmedTicket = {
  bookingId: 'b1',
  referenceId: 'MP-1001',
  movieId: 'mysaa',
  movieTitle: 'Mysaa',
  posterKey: 'mysaa',
  certification: 'U/A',
  language: 'Telugu',
  format: '2D',
  theaterId: 'p1',
  theaterName: 'Cinemart',
  theaterAddress: 'RC Puram',
  theaterMapsUri: null,
  screenLabel: 'Screen 5',
  soundLabel: 'Dolby Atmos',
  showDateIso: '2026-12-30',
  showDateLabel: 'Today, 30 Dec',
  showTimeLabel: '07:15 PM',
  seatIds: ['B1', 'B2'],
  ticketSubtotalInr: 580,
  convenienceFeeInr: 47, // ₹40 base + ₹7 GST
  totalAmountInr: 627,
  paymentMethod: 'upi',
  paymentDetail: 'example@paytm',
  bookedAtIso: '2026-12-30T10:00:00.000Z',
};

test('clamps partner settings within safe bounds', () => {
  assert.deepEqual(
    clampPartnerSettings({ commissionRatePct: 99, feePerSeatInr: -5, payoutUpiId: '  owner@paytm  ' }),
    {
      commissionRatePct: 25,
      feePerSeatInr: 0,
      payoutUpiId: 'owner@paytm',
    },
  );
  assert.deepEqual(clampPartnerSettings({ commissionRatePct: 12.4, feePerSeatInr: 25 }), {
    commissionRatePct: 12,
    feePerSeatInr: 25,
    payoutUpiId: '',
  });
});

test('calculates exact commission and fee earned on 1 ticket', () => {
  const oneGold = getSingleTicketProfitBreakdown('Gold', 220, {
    commissionRatePct: 10,
    feePerSeatInr: 20,
  });
  assert.equal(oneGold.ticketPriceInr, 220);
  assert.equal(oneGold.commissionInr, 22);
  assert.equal(oneGold.baseFeeInr, 20);
  assert.equal(oneGold.gstOnFeeInr, 4);
  assert.equal(oneGold.customerPaysInr, 244);
  assert.equal(oneGold.yourProfitInr, 42); // ₹22 commission + ₹20 fee
  assert.equal(oneGold.theatreShareInr, 198);
});

test('calculates per-booking partner profit, GST, and theatre share accurately', () => {
  const row = calculateTicketProfitBreakdown(SAMPLE_TICKET, {
    commissionRatePct: 10,
    feePerSeatInr: 20,
  });
  assert.equal(row.ticketSubtotalInr, 580);
  assert.equal(row.baseHandlingFeeInr, 40);
  assert.equal(row.gstOnFeeInr, 7);
  assert.equal(row.commissionInr, 58);
  assert.equal(row.yourProfitInr, 98); // ₹58 commission + ₹40 base handling fee
  assert.equal(row.theatreShareInr, 522);
});

test('summarizes earnings and average profit per ticket across multiple bookings', () => {
  const second: ConfirmedTicket = {
    ...SAMPLE_TICKET,
    bookingId: 'b2',
    referenceId: 'MP-1002',
    seatIds: ['C1', 'C2', 'C3'],
    ticketSubtotalInr: 660,
    convenienceFeeInr: 71, // ₹60 base + ₹11 GST
    totalAmountInr: 731,
  };
  const summary = summarizePartnerEarnings([SAMPLE_TICKET, second], {
    commissionRatePct: 10,
    feePerSeatInr: 20,
  });
  assert.equal(summary.bookingCount, 2);
  assert.equal(summary.totalSeats, 5);
  assert.equal(summary.totalTicketSalesInr, 1240);
  assert.equal(summary.totalCommissionInr, 124);
  assert.equal(summary.totalBaseFeeInr, 100);
  assert.equal(summary.totalGstOnFeeInr, 18);
  assert.equal(summary.totalYourProfitInr, 224);
  assert.equal(summary.totalTheatreShareInr, 1116);
  assert.equal(summary.avgProfitPerTicketInr, 45);
  assert.equal(summary.effectiveMarginPct, 18.1);
});
