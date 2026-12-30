import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import {
  clampPartnerSettings,
  type BookingProfitRow,
  type PartnerSettings,
} from './partnerProfit';
import { isValidUpiId } from './payment';

export const APP_OWNER_EMAIL = 'haripriyamotordrivingschool@gmail.com';

export type BankAccountType = 'Savings' | 'Current';

export interface OwnerBankDetails {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  accountType: BankAccountType;
  branchName: string;
  payoutUpiId: string;
  updatedAtIso?: string;
}

export interface OwnerBankFormDraft {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  accountType: BankAccountType;
  branchName: string;
  payoutUpiId: string;
}

export const EMPTY_BANK_DRAFT: OwnerBankFormDraft = {
  accountHolderName: '',
  bankName: '',
  accountNumber: '',
  confirmAccountNumber: '',
  ifscCode: '',
  accountType: 'Savings',
  branchName: '',
  payoutUpiId: '',
};

const ACCOUNT_NUMBER_REGEX = /^[0-9]{9,18}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function isVerifiedAppOwner(
  user: Pick<User, 'email' | 'emailVerified'> | null | undefined,
): boolean {
  if (!user || !user.email || user.emailVerified !== true) {
    return false;
  }
  return user.email.trim().toLowerCase() === APP_OWNER_EMAIL;
}

export function normalizeAccountNumber(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 18);
}

export function normalizeIfscCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 11);
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = normalizeAccountNumber(accountNumber);
  if (!digits) return '';
  if (digits.length <= 4) return digits;
  const last4 = digits.slice(-4);
  return `•••• •••• ${last4}`;
}

export interface BankValidationResult {
  valid: boolean;
  error: string | null;
  normalized: OwnerBankDetails | null;
}

export function validateOwnerBankDetails(
  draft: OwnerBankFormDraft,
): BankValidationResult {
  const accountHolderName = draft.accountHolderName.trim().slice(0, 120);
  const bankName = draft.bankName.trim().slice(0, 120);
  const accountNumber = normalizeAccountNumber(draft.accountNumber);
  const confirmAccountNumber = normalizeAccountNumber(draft.confirmAccountNumber);
  const ifscCode = normalizeIfscCode(draft.ifscCode);
  const branchName = draft.branchName.trim().slice(0, 120);
  const payoutUpiId = draft.payoutUpiId.trim().slice(0, 80);
  const accountType: BankAccountType =
    draft.accountType === 'Current' ? 'Current' : 'Savings';

  if (accountHolderName.length < 2) {
    return {
      valid: false,
      error: 'Enter the account holder name (at least 2 characters).',
      normalized: null,
    };
  }
  if (bankName.length < 2) {
    return {
      valid: false,
      error: 'Enter your bank name (for example, State Bank of India or HDFC Bank).',
      normalized: null,
    };
  }
  if (!ACCOUNT_NUMBER_REGEX.test(accountNumber)) {
    return {
      valid: false,
      error: 'Account number must contain 9 to 18 digits.',
      normalized: null,
    };
  }
  if (confirmAccountNumber !== accountNumber) {
    return {
      valid: false,
      error: 'Account number and confirm account number do not match.',
      normalized: null,
    };
  }
  if (!IFSC_REGEX.test(ifscCode)) {
    return {
      valid: false,
      error: 'Enter a valid 11-character IFSC code (for example, SBIN0001234).',
      normalized: null,
    };
  }
  if (payoutUpiId && !isValidUpiId(payoutUpiId)) {
    return {
      valid: false,
      error: 'Enter a valid payout UPI ID (for example, yourname@paytm) or leave it blank.',
      normalized: null,
    };
  }

  return {
    valid: true,
    error: null,
    normalized: {
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode,
      accountType,
      branchName,
      payoutUpiId,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  // Mitigate spreadsheet formula injection when exported ledger is opened in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildBookingsCsv(
  rows: (BookingProfitRow & { payoutStatus?: 'pending' | 'settled' })[],
  commissionRatePct: number,
): string {
  const headers = [
    'Reference ID',
    'Movie',
    'Theater',
    'Show Date',
    'Show Time',
    'Seats',
    'Seat Count',
    'Ticket Subtotal (INR)',
    'Handling Fee Excl GST (INR)',
    'GST On Fee (INR)',
    `Commission ${commissionRatePct}% (INR)`,
    'Owner Profit (INR)',
    'Theatre Share (INR)',
    'Gross Collected (INR)',
    'Payout Status',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.referenceId,
        row.movieTitle,
        row.theaterName,
        row.showDateLabel,
        row.showTimeLabel,
        row.seatIds.join(' '),
        row.seatCount,
        row.ticketSubtotalInr,
        row.baseHandlingFeeInr,
        row.gstOnFeeInr,
        row.commissionInr,
        row.yourProfitInr,
        row.theatreShareInr,
        row.totalAmountInr,
        row.payoutStatus === 'settled' ? 'Settled' : 'Pending',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}

const PRICING_DOC_PATH = 'appConfig/pricing';
const OWNER_BANK_DOC_PATH = 'ownerPrivate/payoutBank';

export async function loadPlatformPricingFromCloud(): Promise<PartnerSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'pricing'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return clampPartnerSettings({
      commissionRatePct:
        typeof data.commissionRatePct === 'number' ? data.commissionRatePct : undefined,
      feePerSeatInr:
        typeof data.feePerSeatInr === 'number' ? data.feePerSeatInr : undefined,
    });
  } catch {
    // Gracefully fall back to local defaults if config doc is not yet created or offline
    return null;
  }
}

export async function savePlatformPricingToCloud(
  settings: Pick<PartnerSettings, 'commissionRatePct' | 'feePerSeatInr'>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) return;

  const safe = clampPartnerSettings(settings);
  const ref = doc(db, 'appConfig', 'pricing');

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        commissionRatePct: safe.commissionRatePct,
        feePerSeatInr: safe.feePerSeatInr,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        commissionRatePct: safe.commissionRatePct,
        feePerSeatInr: safe.feePerSeatInr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PRICING_DOC_PATH);
  }
}

export async function loadOwnerBankFromCloud(): Promise<OwnerBankDetails | null> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) return null;

  try {
    const snap = await getDoc(doc(db, 'ownerPrivate', 'payoutBank'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const updatedAtIso =
      typeof data.updatedAt?.toDate === 'function'
        ? (data.updatedAt.toDate() as Date).toISOString()
        : undefined;
    return {
      accountHolderName: String(data.accountHolderName ?? ''),
      bankName: String(data.bankName ?? ''),
      accountNumber: normalizeAccountNumber(String(data.accountNumber ?? '')),
      ifscCode: normalizeIfscCode(String(data.ifscCode ?? '')),
      accountType: data.accountType === 'Current' ? 'Current' : 'Savings',
      branchName: String(data.branchName ?? ''),
      payoutUpiId: String(data.payoutUpiId ?? ''),
      updatedAtIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, OWNER_BANK_DOC_PATH);
  }
}

export async function saveOwnerBankToCloud(details: OwnerBankDetails): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) {
    throw new Error('Only the verified app owner can update payout bank details.');
  }

  const ref = doc(db, 'ownerPrivate', 'payoutBank');
  const payload: Record<string, unknown> = {
    accountHolderName: details.accountHolderName.trim().slice(0, 120),
    bankName: details.bankName.trim().slice(0, 120),
    accountNumber: normalizeAccountNumber(details.accountNumber),
    ifscCode: normalizeIfscCode(details.ifscCode),
    accountType: details.accountType === 'Current' ? 'Current' : 'Savings',
    branchName: details.branchName.trim().slice(0, 120),
    payoutUpiId: details.payoutUpiId.trim().slice(0, 80),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, OWNER_BANK_DOC_PATH);
  }
}

export async function deleteOwnerBankFromCloud(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) return;

  try {
    await deleteDoc(doc(db, 'ownerPrivate', 'payoutBank'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, OWNER_BANK_DOC_PATH);
  }
}

export async function updateBookingPayoutStatusInCloud(
  bookingId: string,
  payoutStatus: 'pending' | 'settled',
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) return;

  const cleanId = bookingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!cleanId) return;

  try {
    await updateDoc(doc(db, 'bookings', cleanId), {
      payoutStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${cleanId}`);
  }
}
