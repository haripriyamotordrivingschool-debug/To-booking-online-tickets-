import assert from 'node:assert/strict';
import test from 'node:test';
import { getBarcodePattern, getPassFilename, ticketToPassData } from './ticketPass';

test('getPassFilename sanitizes unsafe characters and appends .png', () => {
  assert.equal(getPassFilename('MP-2026-AB12'), 'MoviePay-MP-2026-AB12.png');
  assert.equal(getPassFilename('MP/2026: *?'), 'MoviePay-MP2026.png');
  assert.equal(getPassFilename('   '), 'MoviePay-ticket.png');
});

test('getBarcodePattern is deterministic and returns requested length of valid widths', () => {
  const first = getBarcodePattern('MP-9901', 36);
  const second = getBarcodePattern('MP-9901', 36);
  const other = getBarcodePattern('MP-9902', 36);

  assert.equal(first.length, 36);
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, other);
  for (const w of first) {
    assert.ok(w === 1 || w === 2 || w === 4, `unexpected bar width ${w}`);
  }
});

test('ticketToPassData preserves screen number, sound label, and seat tier summary', () => {
  const pass = ticketToPassData({
    bookingId: 'b1',
    referenceId: 'MP-7701',
    movieId: 'mysaa',
    movieTitle: 'Mysaa',
    posterKey: 'mysaa',
    certification: 'U/A',
    language: 'Telugu',
    format: 'IMAX',
    theaterId: 'p1',
    theaterName: 'Cinemart',
    theaterAddress: 'RC Puram',
    theaterMapsUri: null,
    screenLabel: 'Screen 1',
    soundLabel: 'IMAX Laser',
    showDateIso: '2026-12-30',
    showDateLabel: 'Today, 30 Dec',
    showTimeLabel: '07:15 PM',
    seatIds: ['B4', 'B5'],
    seatTierSummary: 'Gold × 2 (₹390)',
    ticketSubtotalInr: 780,
    convenienceFeeInr: 40,
    totalAmountInr: 820,
    paymentMethod: 'upi',
    paymentDetail: 'demo@ybl',
    bookedAtIso: '2026-12-30T10:00:00.000Z',
  });
  assert.equal(pass.screenLabel, 'Screen 1');
  assert.equal(pass.soundLabel, 'IMAX Laser');
  assert.equal(pass.seatTierSummary, 'Gold × 2 (₹390)');
});
