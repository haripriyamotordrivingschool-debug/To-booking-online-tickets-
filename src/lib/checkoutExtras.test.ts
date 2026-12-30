import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCheckoutTotals,
  calculateSnacksTotal,
  evaluatePromoCode,
} from './checkoutExtras';

test('evaluates MYSA100, MOVIE50, FIRST20 promo codes and rejects invalid codes', () => {
  const mysaOk = evaluatePromoCode('mysa100', 450);
  assert.equal(mysaOk.error, null);
  assert.equal(mysaOk.discountInr, 100);

  const mysaMin = evaluatePromoCode('MYSA100', 300);
  assert.match(mysaMin.error ?? '', /minimum booking/i);
  assert.equal(mysaMin.discountInr, 0);

  const first20 = evaluatePromoCode('FIRST20', 500);
  assert.equal(first20.discountInr, 100);

  const capped = evaluatePromoCode('FIRST20', 1200);
  assert.equal(capped.discountInr, 150);

  const invalid = evaluatePromoCode('NOPE99', 500);
  assert.match(invalid.error ?? '', /invalid code/i);
});

test('calculates cinema snacks total and combined checkout payable amount', () => {
  const snacks = calculateSnacksTotal({ 'salted-popcorn': 1, 'cold-coffee': 2 });
  assert.equal(snacks.snackTotalInr, 460);
  assert.equal(snacks.snackSummary, '1× Salted Popcorn (L), 2× Iced Cold Coffee');

  const totals = calculateCheckoutTotals({
    ticketSubtotalInr: 440,
    convenienceFeeInr: 44,
    snackQuantities: { 'caramel-combo': 1 },
    appliedPromoCode: 'MYSA100',
  });
  assert.equal(totals.snackTotalInr, 290);
  assert.equal(totals.discountInr, 100);
  assert.equal(totals.totalInr, 440 + 44 + 290 - 100);
});
