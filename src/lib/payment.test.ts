import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TICKET_AMOUNT_INR,
  buildDemoQrMatrix,
  detectCardBrand,
  formatCardNumber,
  formatCountdown,
  formatExpiry,
  formatInr,
  getExpectedCvvLength,
  getPaymentDetailSummary,
  getUpiDeepLinkPreview,
  isValidUpiId,
  validatePaymentInput,
  type PaymentFormDetails,
} from './payment';

const BASE_DETAILS: PaymentFormDetails = {
  upiId: 'example@ybl',
  cardNumber: '4242 4242 4242 4242',
  cardName: 'Aarav Rao',
  cardExpiry: '08/29',
  cardCvv: '123',
  bankId: 'sbi',
};

const FIXED_NOW = new Date(2026, 11, 30);

test('formats INR amount and default ₹450 ticket price', () => {
  assert.equal(formatInr(DEFAULT_TICKET_AMOUNT_INR), '₹450');
  assert.equal(formatInr(125000), '₹1,25,000');
});

test('validates UPI, 16-digit Card, CVV, and Net Banking inputs', () => {
  assert.equal(isValidUpiId('example@ybl'), true);
  assert.equal(isValidUpiId('a@b'), false);
  assert.equal(isValidUpiId('bad-upi'), false);

  assert.equal(validatePaymentInput('upi', BASE_DETAILS, 450, FIXED_NOW), null);
  assert.equal(
    validatePaymentInput('upi', { ...BASE_DETAILS, upiId: '' }, 450, FIXED_NOW, 'qr'),
    null,
  );
  assert.match(
    validatePaymentInput('upi', { ...BASE_DETAILS, upiId: 'bad-upi' }, 450, FIXED_NOW) ?? '',
    /valid UPI ID/i,
  );
  assert.equal(validatePaymentInput('card', BASE_DETAILS, 450, FIXED_NOW), null);
  assert.match(
    validatePaymentInput('card', { ...BASE_DETAILS, cardNumber: '4242 4242' }, 450, FIXED_NOW) ?? '',
    /16-digit/i,
  );
  assert.match(
    validatePaymentInput('card', { ...BASE_DETAILS, cardExpiry: '01/25' }, 450, FIXED_NOW) ?? '',
    /expired/i,
  );
  assert.match(
    validatePaymentInput('card', { ...BASE_DETAILS, cardCvv: '12' }, 450, FIXED_NOW) ?? '',
    /CVV/i,
  );
  assert.match(
    validatePaymentInput('card', { ...BASE_DETAILS, cardCvv: '' }, 450, FIXED_NOW) ?? '',
    /CVV/i,
  );
  assert.equal(validatePaymentInput('netbanking', BASE_DETAILS, 450, FIXED_NOW), null);
  assert.match(
    validatePaymentInput('netbanking', { ...BASE_DETAILS, bankId: '' }, 450, FIXED_NOW) ?? '',
    /select your bank/i,
  );
});

test('detects card brand and expected CVV length', () => {
  assert.equal(detectCardBrand('4242 4242'), 'visa');
  assert.equal(detectCardBrand('5100 0000'), 'mastercard');
  assert.equal(detectCardBrand('6070 0000'), 'rupay');
  assert.equal(detectCardBrand('3782 8224'), 'amex');
  assert.equal(getExpectedCvvLength('visa'), 3);
  assert.equal(getExpectedCvvLength('amex'), 4);
});

test('formats card number, expiry, and summaries', () => {
  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatExpiry('0829'), '08/29');
  assert.equal(getPaymentDetailSummary('card', BASE_DETAILS), 'Card ending •••• 4242');
  assert.equal(getPaymentDetailSummary('netbanking', BASE_DETAILS), 'SBI');
  assert.equal(getPaymentDetailSummary('upi', { ...BASE_DETAILS, upiId: '' }, 'qr'), 'UPI QR (Demo)');
});

test('formats countdown timer and builds deterministic demo QR matrix', () => {
  assert.equal(formatCountdown(300), '05:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(-4), '00:00');

  const m1 = buildDemoQrMatrix('moviepay-450-1');
  const m2 = buildDemoQrMatrix('moviepay-450-1');
  const m3 = buildDemoQrMatrix('moviepay-900-2');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  // Finder corners are filled
  assert.equal(m1[0][0], true);
  assert.equal(m1[3][3], true);
  assert.equal(m1[0][20], true);
  assert.equal(m1[20][0], true);
  assert.deepEqual(m1, m2);
  assert.notDeepEqual(m1, m3);

  const uri = getUpiDeepLinkPreview(540, 'MYSA');
  assert.match(uri, /^upi:\/\/pay\?/);
  assert.match(uri, /am=540/);
  assert.match(uri, /cu=INR/);
});
