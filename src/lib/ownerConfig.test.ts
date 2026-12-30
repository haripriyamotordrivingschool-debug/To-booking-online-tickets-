import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_OWNER_EMAIL,
  buildBookingsCsv,
  isVerifiedAppOwner,
  maskAccountNumber,
  normalizeAccountNumber,
  normalizeIfscCode,
  validateOwnerBankDetails,
} from './ownerConfig';

test('recognizes only the verified app creator email as owner', () => {
  assert.equal(isVerifiedAppOwner(null), false);
  assert.equal(
    isVerifiedAppOwner({ email: APP_OWNER_EMAIL, emailVerified: false }),
    false,
  );
  assert.equal(
    isVerifiedAppOwner({ email: 'other@example.com', emailVerified: true }),
    false,
  );
  assert.equal(
    isVerifiedAppOwner({ email: APP_OWNER_EMAIL.toUpperCase(), emailVerified: true }),
    true,
  );
});

test('normalizes and masks bank account numbers and IFSC codes', () => {
  assert.equal(normalizeAccountNumber('1234-5678 9012'), '123456789012');
  assert.equal(normalizeIfscCode('sbin 0001234'), 'SBIN0001234');
  assert.equal(maskAccountNumber('123456789012'), '•••• •••• 9012');
  assert.equal(maskAccountNumber(''), '');
});

test('validates bank payout details matching blueprint rules', () => {
  const valid = validateOwnerBankDetails({
    accountHolderName: 'Hari Priya Motors',
    bankName: 'State Bank of India',
    accountNumber: '123456789012',
    confirmAccountNumber: '123456789012',
    ifscCode: 'sbin0001234',
    accountType: 'Current',
    branchName: 'Hyderabad Main',
    payoutUpiId: 'haripriya@sbi',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.error, null);
  assert.equal(valid.normalized?.ifscCode, 'SBIN0001234');
  assert.equal(valid.normalized?.accountType, 'Current');

  const mismatch = validateOwnerBankDetails({
    accountHolderName: 'Hari Priya',
    bankName: 'HDFC Bank',
    accountNumber: '123456789012',
    confirmAccountNumber: '123456789099',
    ifscCode: 'HDFC0001234',
    accountType: 'Savings',
    branchName: '',
    payoutUpiId: '',
  });
  assert.equal(mismatch.valid, false);

  const badIfsc = validateOwnerBankDetails({
    accountHolderName: 'Hari Priya',
    bankName: 'HDFC Bank',
    accountNumber: '123456789012',
    confirmAccountNumber: '123456789012',
    ifscCode: 'INVALID123',
    accountType: 'Savings',
    branchName: '',
    payoutUpiId: '',
  });
  assert.equal(badIfsc.valid, false);
});

test('exports bookings CSV with formula-injection neutralization', () => {
  const csv = buildBookingsCsv(
    [
      {
        bookingId: 'b1',
        referenceId: 'MP-1001',
        movieTitle: '=cmd|calc',
        theaterName: 'AMB, Gachibowli',
        showDateLabel: 'Today',
        showTimeLabel: '07:15 PM',
        seatCount: 2,
        seatIds: ['B1', 'B2'],
        ticketSubtotalInr: 440,
        convenienceFeeInr: 47,
        baseHandlingFeeInr: 40,
        gstOnFeeInr: 7,
        commissionInr: 44,
        yourProfitInr: 84,
        theatreShareInr: 396,
        totalAmountInr: 487,
        paymentDetail: 'demo@upi',
        payoutStatus: 'settled',
      },
    ],
    10,
  );
  assert.ok(csv.includes("'=cmd|calc"));
  assert.ok(csv.includes('"AMB, Gachibowli"'));
  assert.ok(csv.includes('Settled'));
});
