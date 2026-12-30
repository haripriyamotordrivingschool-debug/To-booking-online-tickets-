import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeatLayout,
  calculateTicketPricing,
  formatDistanceLabel,
  formatRuntime,
  formatSeatTierSummary,
  getOccupiedSeats,
  getScreenMeta,
  getShowtimeTierPrices,
  getShowtimesForTheater,
  getUpcomingShowDates,
  haversineDistanceKm,
} from './booking';
import { NOW_SHOWING_MOVIES } from './movies';

test('builds complete 3-tier cinema seat layout with optional dynamic prices', () => {
  const defaultSeats = buildSeatLayout();
  assert.equal(defaultSeats.length, 70);
  assert.equal(defaultSeats.filter((s) => s.tier === 'recliner').length, 10);
  assert.equal(defaultSeats.filter((s) => s.tier === 'gold').length, 30);
  assert.equal(defaultSeats.filter((s) => s.tier === 'silver').length, 30);

  const customSeats = buildSeatLayout({ recliner: 460, gold: 290, silver: 210 });
  assert.equal(customSeats.find((s) => s.tier === 'recliner')?.priceInr, 460);
  assert.equal(customSeats.find((s) => s.tier === 'gold')?.priceInr, 290);
  assert.equal(customSeats.find((s) => s.tier === 'silver')?.priceInr, 210);
});

test('formats seat tier summary cleanly in tier order', () => {
  const summary = formatSeatTierSummary([
    { tier: 'silver', priceInr: 170 },
    { tier: 'gold', priceInr: 240 },
    { tier: 'gold', priceInr: 240 },
  ]);
  assert.equal(summary, 'Gold × 2 (₹240), Silver × 1 (₹170)');
});

test('calculates ticket subtotal, handling fee + GST, partner commission, and total in INR', () => {
  const pricing = calculateTicketPricing([
    { priceInr: 220 },
    { priceInr: 220 },
  ]);
  assert.equal(pricing.subtotalInr, 440);
  assert.equal(pricing.baseFeeInr, 40);
  assert.equal(pricing.gstOnFeeInr, 7);
  assert.equal(pricing.convenienceFeeInr, 47);
  assert.equal(pricing.partnerCommissionInr, 44);
  assert.equal(pricing.theatreNetPayoutInr, 396);
  assert.equal(pricing.totalInr, 487);
});

test('generates deterministic occupied seats including newly booked seats', () => {
  const first = getOccupiedSeats('show-123', ['B5']);
  const second = getOccupiedSeats('show-123', ['B5']);
  assert.deepEqual(first, second);
  assert.equal(first.includes('B5'), true);
});

test('assigns deterministic screen numbers, sound specs, and BookMyShow-style tier prices', () => {
  const imaxScreen = getScreenMeta('place-abc', 'mysaa', 'IMAX', 0);
  assert.equal(imaxScreen.screenNumber, 1);
  assert.equal(imaxScreen.screenLabel, 'Screen 1');
  assert.ok(imaxScreen.soundLabel.startsWith('IMAX'));

  const morning = getShowtimeTierPrices('2D', 150, 'place-abc', '10:15 AM');
  const prime = getShowtimeTierPrices('2D', 150, 'place-abc', '07:15 PM');
  const imax = getShowtimeTierPrices('IMAX', 150, 'place-abc', '07:15 PM');

  assert.ok(morning.silver < prime.silver);
  assert.ok(prime.silver < prime.gold && prime.gold < prime.recliner);
  assert.ok(imax.silver > prime.silver);

  const slots = getShowtimesForTheater(NOW_SHOWING_MOVIES[0], 'place-abc', '2026-12-30', 'All');
  assert.equal(slots.length, 5);
  for (const slot of slots) {
    assert.ok(slot.screenLabel.startsWith('Screen '));
    assert.ok(slot.soundLabel.length > 0);
    assert.equal(slot.minPriceInr, slot.tierPrices.silver);
  }
});

test('computes Haversine distance and readable labels', () => {
  const dist = haversineDistanceKm(
    { lat: 17.385, lng: 78.4867 },
    { lat: 17.4239, lng: 78.4738 },
  );
  assert.equal(dist > 4 && dist < 5, true);
  assert.equal(formatDistanceLabel(0.6), '600 m away');
  assert.equal(formatDistanceLabel(4.5), '4.5 km away');
  assert.equal(formatRuntime(138), '2h 18m');
});

test('builds 6 upcoming show dates starting Today', () => {
  const dates = getUpcomingShowDates(6, new Date(2026, 11, 30));
  assert.equal(dates.length, 6);
  assert.equal(dates[0].dayLabel, 'Today');
  assert.equal(dates[1].dayLabel, 'Tomorrow');
  assert.equal(dates[0].isoDate, '2026-12-30');
});
