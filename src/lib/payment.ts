import type { PaymentMethod } from './types';

export const PAYMENT_BANKS = [
  { id: 'sbi', name: 'SBI' },
  { id: 'hdfc', name: 'HDFC' },
  { id: 'icici', name: 'ICICI' },
  { id: 'axis', name: 'Axis' },
  { id: 'kotak', name: 'Kotak Mahindra Bank' },
  { id: 'indusind', name: 'IndusInd Bank' },
] as const;

export const DEFAULT_TICKET_AMOUNT_INR = 450;

export const UPI_HANDLES = ['@ybl', '@okaxis', '@okhdfcbank', '@okicici', '@paytm', '@upi'] as const;

export const UPI_APPS = [
  { id: 'paytm', label: 'Paytm', handle: '@paytm' },
  { id: 'phonepe', label: 'PhonePe', handle: '@ybl' },
  { id: 'gpay', label: 'Google Pay', handle: '@okhdfcbank' },
  { id: 'bhim', label: 'BHIM', handle: '@upi' },
] as const;

export type CardBrand = 'visa' | 'mastercard' | 'rupay' | 'amex' | 'card';
export type UpiSubMode = 'id' | 'qr';

export const UPI_QR_EXPIRY_SECONDS = 300;

export function formatCountdown(totalSeconds: number): string {
  const clamped = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Generates a deterministic QR-style boolean matrix (finder patterns + timing + seeded modules)
 * strictly for the clearly labeled demo QR preview UI.
 */
export function buildDemoQrMatrix(seed: string, size = 21): boolean[][] {
  const dim = Math.max(21, size);
  const matrix: boolean[][] = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => false),
  );
  const reserved: boolean[][] = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => false),
  );

  const placeFinder = (row0: number, col0: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row0 + r;
        const cc = col0 + c;
        if (rr < 0 || rr >= dim || cc < 0 || cc >= dim) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false;
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          matrix[rr][cc] = true;
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          matrix[rr][cc] = true;
        } else {
          matrix[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, dim - 7);
  placeFinder(dim - 7, 0);

  for (let i = 8; i < dim - 8; i += 1) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) % 2 === 0;
  };

  for (let r = 0; r < dim; r += 1) {
    for (let c = 0; c < dim; c += 1) {
      if (!reserved[r][c]) {
        matrix[r][c] = nextBit();
      }
    }
  }

  return matrix;
}

export function getUpiDeepLinkPreview(amountInr: number, refNote = 'MoviePayDemo'): string {
  const safeAmount = Number.isFinite(amountInr) ? Math.max(1, Math.round(amountInr)) : 0;
  const note = encodeURIComponent(refNote.trim() || 'MoviePayDemo');
  return `upi://pay?pa=moviepay.demo@okaxis&pn=Movie%20Pay%20Demo&am=${safeAmount}&cu=INR&tn=${note}`;
}

export function isValidUpiId(raw: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(raw.trim());
}

export function detectCardBrand(cardNumber: string): CardBrand {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^(34|37)/.test(digits)) return 'amex';
  if (/^(60|65|81|82|508)/.test(digits)) return 'rupay';
  return 'card';
}

export function getCardBrandLabel(brand: CardBrand): string {
  switch (brand) {
    case 'visa':
      return 'VISA';
    case 'mastercard':
      return 'Mastercard';
    case 'rupay':
      return 'RuPay';
    case 'amex':
      return 'Amex';
    default:
      return '';
  }
}

export function getExpectedCvvLength(brand: CardBrand): 3 | 4 {
  return brand === 'amex' ? 4 : 3;
}

export interface PaymentFormDetails {
  upiId: string;
  cardNumber: string;
  cardName: string;
  cardExpiry: string;
  cardCvv: string;
  bankId: string;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function validatePaymentInput(
  method: PaymentMethod,
  details: PaymentFormDetails,
  amountInr: number,
  now: Date = new Date(),
  upiMode: UpiSubMode = 'id',
): string | null {
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    return 'Select at least one seat or enter an amount greater than ₹0.';
  }

  if (method === 'upi') {
    if (upiMode === 'qr') {
      return null;
    }
    const upi = details.upiId.trim();
    if (!upi) {
      return 'Enter your UPI ID (for example, example@ybl).';
    }
    if (!isValidUpiId(upi)) {
      return 'Enter a valid UPI ID format (for example, example@ybl).';
    }
    return null;
  }

  if (method === 'card') {
    const digits = details.cardNumber.replace(/\D/g, '');
    if (digits.length !== 16) {
      return 'Enter a valid 16-digit card number.';
    }
    if (!details.cardName.trim() || details.cardName.trim().length < 2) {
      return 'Enter the cardholder name.';
    }
    const expiry = details.cardExpiry.trim();
    const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
    if (!match) {
      return 'Enter card expiry in MM/YY format.';
    }
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    if (month < 1 || month > 12) {
      return 'Enter a valid expiry month (01–12).';
    }
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return 'This card has expired. Use a future expiry date.';
    }
    const cvv = details.cardCvv.replace(/\D/g, '');
    const brand = detectCardBrand(digits);
    const expected = getExpectedCvvLength(brand);
    if (brand === 'amex' && cvv.length !== 4) {
      return 'Enter the 4-digit CVV printed on the front of your Amex card.';
    }
    if (cvv.length < 3 || cvv.length > 4) {
      return `Enter a valid ${expected}-digit CVV.`;
    }
    return null;
  }

  if (method === 'netbanking') {
    const valid = PAYMENT_BANKS.some((b) => b.id === details.bankId);
    if (!valid) {
      return 'Select your bank to continue with Net Banking.';
    }
    return null;
  }

  return 'Select a payment mode.';
}

export function getMethodLabel(method: PaymentMethod): string {
  if (method === 'upi') return 'UPI';
  if (method === 'card') return 'Card';
  return 'Net Banking';
}

export function getPaymentDetailSummary(
  method: PaymentMethod,
  details: PaymentFormDetails,
  upiMode: UpiSubMode = 'id',
): string {
  if (method === 'upi') {
    return upiMode === 'qr' ? 'UPI QR (Demo)' : details.upiId.trim();
  }
  if (method === 'card') {
    const digits = details.cardNumber.replace(/\D/g, '');
    return `Card ending •••• ${digits.slice(-4)}`;
  }
  return PAYMENT_BANKS.find((b) => b.id === details.bankId)?.name ?? 'Net Banking';
}

export function generateBookingRef(now: Date = new Date()): string {
  const stamp = String(now.getTime()).slice(-6);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MP-${stamp}-${rand}`;
}
