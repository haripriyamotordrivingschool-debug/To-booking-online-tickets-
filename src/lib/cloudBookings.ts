import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { isVerifiedAppOwner } from './ownerConfig';
import type { ConfirmedTicket, MovieLanguage, PaymentMethod, PosterKey, ScreenFormat } from './types';

const BOOKINGS_COLLECTION = 'bookings';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `mp-${Date.now()}`;
}

function mapBookingDoc(d: QueryDocumentSnapshot): ConfirmedTicket {
  const data = d.data();
  const createdAtIso =
    typeof data.createdAt?.toDate === 'function'
      ? (data.createdAt.toDate() as Date).toISOString()
      : new Date().toISOString();
  return {
    bookingId: d.id,
    referenceId: String(data.referenceId ?? d.id),
    movieId: String(data.movieId ?? ''),
    movieTitle: String(data.movieTitle ?? 'Movie Ticket'),
    posterKey: (data.posterKey ?? 'deccan_epic') as PosterKey,
    certification: String(data.certification ?? 'U/A'),
    language: (data.language ?? 'Telugu') as MovieLanguage,
    format: (data.format ?? '2D') as ScreenFormat,
    theaterId: String(data.theaterId ?? ''),
    theaterName: String(data.theaterName ?? ''),
    theaterAddress: String(data.theaterAddress ?? ''),
    theaterMapsUri:
      typeof data.theaterMapsUri === 'string' ? data.theaterMapsUri : null,
    screenLabel:
      typeof data.screenLabel === 'string' ? data.screenLabel : undefined,
    soundLabel:
      typeof data.soundLabel === 'string' ? data.soundLabel : undefined,
    showDateIso: String(data.showDateIso ?? ''),
    showDateLabel: String(data.showDateLabel ?? ''),
    showTimeLabel: String(data.showTimeLabel ?? ''),
    seatIds: Array.isArray(data.seatIds) ? (data.seatIds as string[]) : [],
    seatTierSummary:
      typeof data.seatTierSummary === 'string' ? data.seatTierSummary : undefined,
    ticketSubtotalInr: Number(data.ticketSubtotalInr ?? 0),
    convenienceFeeInr: Number(data.convenienceFeeInr ?? 0),
    snackTotalInr:
      typeof data.snackTotalInr === 'number' ? data.snackTotalInr : undefined,
    snackSummary:
      typeof data.snackSummary === 'string' ? data.snackSummary : undefined,
    promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
    discountInr:
      typeof data.discountInr === 'number' ? data.discountInr : undefined,
    totalAmountInr: Number(data.totalAmountInr ?? 0),
    paymentMethod: (data.paymentMethod ?? 'upi') as PaymentMethod,
    paymentDetail: String(data.paymentDetail ?? ''),
    bookedAtIso: createdAtIso,
    commissionRatePct:
      typeof data.commissionRatePct === 'number' ? data.commissionRatePct : undefined,
    commissionInr:
      typeof data.commissionInr === 'number' ? data.commissionInr : undefined,
    baseFeeInr: typeof data.baseFeeInr === 'number' ? data.baseFeeInr : undefined,
    payoutStatus: data.payoutStatus === 'settled' ? 'settled' : 'pending',
    customerUid: typeof data.ownerId === 'string' ? data.ownerId : undefined,
  };
}

export async function saveTicketToCloud(ticket: ConfirmedTicket): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const docId = sanitizeId(ticket.bookingId);
  const docPath = `${BOOKINGS_COLLECTION}/${docId}`;

  const payload: Record<string, unknown> = {
    ownerId: uid,
    referenceId: ticket.referenceId.slice(0, 64),
    movieId: sanitizeId(ticket.movieId),
    movieTitle: ticket.movieTitle.slice(0, 160),
    posterKey: ticket.posterKey,
    certification: ticket.certification.slice(0, 16),
    language: ticket.language,
    format: ticket.format,
    theaterId: ticket.theaterId.slice(0, 128),
    theaterName: ticket.theaterName.slice(0, 160),
    theaterAddress: (ticket.theaterAddress ?? '').slice(0, 300),
    showDateIso: ticket.showDateIso.slice(0, 10),
    showDateLabel: ticket.showDateLabel.slice(0, 60),
    showTimeLabel: ticket.showTimeLabel.slice(0, 30),
    seatIds: ticket.seatIds.slice(0, 10),
    ticketSubtotalInr: Math.max(0, Math.round(ticket.ticketSubtotalInr)),
    convenienceFeeInr: Math.max(0, Math.round(ticket.convenienceFeeInr)),
    totalAmountInr: Math.max(1, Math.round(ticket.totalAmountInr)),
    paymentMethod: ticket.paymentMethod,
    paymentDetail: ticket.paymentDetail.slice(0, 120),
    status: 'Confirmed',
    payoutStatus: ticket.payoutStatus === 'settled' ? 'settled' : 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (ticket.theaterMapsUri && ticket.theaterMapsUri.startsWith('https://')) {
    payload.theaterMapsUri = ticket.theaterMapsUri.slice(0, 500);
  }
  if (ticket.screenLabel) {
    payload.screenLabel = ticket.screenLabel.slice(0, 32);
  }
  if (ticket.soundLabel) {
    payload.soundLabel = ticket.soundLabel.slice(0, 40);
  }
  if (ticket.seatTierSummary) {
    payload.seatTierSummary = ticket.seatTierSummary.slice(0, 160);
  }
  if (typeof ticket.snackTotalInr === 'number' && ticket.snackTotalInr > 0) {
    payload.snackTotalInr = Math.round(ticket.snackTotalInr);
  }
  if (ticket.snackSummary) {
    payload.snackSummary = ticket.snackSummary.slice(0, 240);
  }
  if (ticket.promoCode) {
    payload.promoCode = ticket.promoCode.slice(0, 32);
  }
  if (typeof ticket.discountInr === 'number' && ticket.discountInr > 0) {
    payload.discountInr = Math.round(ticket.discountInr);
  }
  if (typeof ticket.commissionRatePct === 'number' && Number.isFinite(ticket.commissionRatePct)) {
    payload.commissionRatePct = Math.max(0, Math.min(25, Math.round(ticket.commissionRatePct)));
  }
  if (typeof ticket.commissionInr === 'number' && Number.isFinite(ticket.commissionInr)) {
    payload.commissionInr = Math.max(0, Math.min(25000, Math.round(ticket.commissionInr)));
  }
  if (typeof ticket.baseFeeInr === 'number' && Number.isFinite(ticket.baseFeeInr)) {
    payload.baseFeeInr = Math.max(0, Math.min(10000, Math.round(ticket.baseFeeInr)));
  }

  try {
    await setDoc(doc(db, BOOKINGS_COLLECTION, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function loadCloudTickets(): Promise<ConfirmedTicket[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];

  try {
    const q = query(
      collection(db, BOOKINGS_COLLECTION),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const tickets = snap.docs.map(mapBookingDoc);
    tickets.sort((a, b) => b.bookedAtIso.localeCompare(a.bookedAtIso));
    return tickets;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
  }
}

export async function loadAllBookingsForOwner(): Promise<ConfirmedTicket[]> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAppOwner(user)) return [];

  try {
    const q = query(collection(db, BOOKINGS_COLLECTION), limit(200));
    const snap = await getDocs(q);
    const tickets = snap.docs.map(mapBookingDoc);
    tickets.sort((a, b) => b.bookedAtIso.localeCompare(a.bookedAtIso));
    return tickets;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
  }
}

export function mergeTicketsByRef(
  cloudTickets: ConfirmedTicket[],
  localTickets: ConfirmedTicket[],
): ConfirmedTicket[] {
  const seen = new Set<string>();
  const merged: ConfirmedTicket[] = [];
  for (const t of [...cloudTickets, ...localTickets]) {
    const key = t.referenceId || t.bookingId;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(t);
    }
  }
  merged.sort((a, b) => b.bookedAtIso.localeCompare(a.bookedAtIso));
  return merged;
}
