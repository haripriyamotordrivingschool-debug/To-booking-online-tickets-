import type {
  ConfirmedTicket,
  LatLngLiteral,
  MovieItem,
  ScreenFormat,
  SeatDefinition,
  SeatTier,
  ShowDateOption,
  ShowtimeSlot,
} from './types';

export const MAX_SEATS_PER_BOOKING = 10;

export const SEAT_TIER_CONFIG: Record<
  SeatTier,
  { label: string; priceInr: number; rows: string[] }
> = {
  recliner: { label: 'Recliner', priceInr: 350, rows: ['A'] },
  gold: { label: 'Gold', priceInr: 220, rows: ['B', 'C', 'D'] },
  silver: { label: 'Silver', priceInr: 150, rows: ['E', 'F', 'G'] },
};

export const SEATS_PER_ROW = 10;
export const CONVENIENCE_FEE_PER_SEAT_INR = 20;
export const FEE_GST_RATE = 0.18;
export const PARTNER_COMMISSION_RATE_PCT = 10;

const TICKETS_STORAGE_KEY = 'movie_pay_booked_tickets_v1';

export function buildSeatLayout(
  tierPrices?: Partial<Record<SeatTier, number>>,
): SeatDefinition[] {
  const seats: SeatDefinition[] = [];
  const tierOrder: SeatTier[] = ['recliner', 'gold', 'silver'];

  for (const tier of tierOrder) {
    const config = SEAT_TIER_CONFIG[tier];
    const priceInr = tierPrices?.[tier] ?? config.priceInr;
    for (const row of config.rows) {
      for (let num = 1; num <= SEATS_PER_ROW; num++) {
        seats.push({
          id: `${row}${num}`,
          row,
          number: num,
          tier,
          priceInr,
        });
      }
    }
  }

  return seats;
}

export function formatSeatTierSummary(
  seats: Pick<SeatDefinition, 'tier' | 'priceInr'>[],
): string {
  const order: SeatTier[] = ['recliner', 'gold', 'silver'];
  const parts: string[] = [];
  for (const tier of order) {
    const matching = seats.filter((s) => s.tier === tier);
    if (matching.length === 0) continue;
    const label = SEAT_TIER_CONFIG[tier].label;
    const price = matching[0].priceInr;
    parts.push(`${label} × ${matching.length} (₹${price})`);
  }
  return parts.join(', ');
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getOccupiedSeats(
  showKey: string,
  bookedSeatIds: string[] = [],
): string[] {
  const allSeats = buildSeatLayout();
  const occupied: string[] = [...bookedSeatIds];
  let state = hashSeed(showKey);

  for (const seat of allSeats) {
    if (occupied.includes(seat.id)) continue;
    state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
    const ratio = (state % 100) / 100;
    const threshold = seat.tier === 'recliner' ? 0.2 : seat.tier === 'gold' ? 0.28 : 0.18;
    if (ratio < threshold) {
      occupied.push(seat.id);
    }
  }

  return Array.from(new Set(occupied));
}

export function calculateTicketPricing(
  selectedSeats: Pick<SeatDefinition, 'priceInr'>[],
  options?: { feePerSeatInr?: number; commissionRatePct?: number },
): {
  subtotalInr: number;
  baseFeeInr: number;
  gstOnFeeInr: number;
  convenienceFeeInr: number;
  partnerCommissionInr: number;
  theatreNetPayoutInr: number;
  totalInr: number;
} {
  const feePerSeat =
    typeof options?.feePerSeatInr === 'number' && Number.isFinite(options.feePerSeatInr)
      ? Math.max(0, Math.round(options.feePerSeatInr))
      : CONVENIENCE_FEE_PER_SEAT_INR;
  const commissionRate =
    typeof options?.commissionRatePct === 'number' && Number.isFinite(options.commissionRatePct)
      ? Math.max(0, Math.min(35, options.commissionRatePct))
      : PARTNER_COMMISSION_RATE_PCT;

  const subtotalInr = selectedSeats.reduce((sum, seat) => sum + seat.priceInr, 0);
  const baseFeeInr = selectedSeats.length * feePerSeat;
  const gstOnFeeInr = Math.round(baseFeeInr * FEE_GST_RATE);
  const convenienceFeeInr = baseFeeInr + gstOnFeeInr;
  const partnerCommissionInr = Math.round((subtotalInr * commissionRate) / 100);
  const theatreNetPayoutInr = Math.max(0, subtotalInr - partnerCommissionInr);
  return {
    subtotalInr,
    baseFeeInr,
    gstOnFeeInr,
    convenienceFeeInr,
    partnerCommissionInr,
    theatreNetPayoutInr,
    totalInr: subtotalInr + convenienceFeeInr,
  };
}

export function haversineDistanceKm(a: LatLngLiteral, b: LatLngLiteral): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function formatDistanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m away`;
  }
  return `${distanceKm.toFixed(1)} km away`;
}

export function getUpcomingShowDates(count = 6, now: Date = new Date()): ShowDateOption[] {
  const dates: ShowDateOption[] = [];
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    const dayLabel =
      i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' });
    const dateNum = String(d.getDate()).padStart(2, '0');
    const monthLabel = d.toLocaleDateString('en-IN', { month: 'short' });
    dates.push({ isoDate, dayLabel, dateNum, monthLabel });
  }

  return dates;
}

const BASE_SHOWTIMES = ['10:15 AM', '01:30 PM', '04:45 PM', '07:15 PM', '10:00 PM'] as const;

const SOUND_SPECS_BY_FORMAT: Record<ScreenFormat, readonly string[]> = {
  IMAX: ['IMAX Laser', 'IMAX Atmos'],
  '3D': ['Dolby Atmos', 'DTS:X 3D'],
  '2D': ['Dolby Atmos', 'Dolby 7.1', '4K Laser', 'DTS:X'],
};

function roundToNearestTen(amount: number): number {
  return Math.max(100, Math.round(amount / 10) * 10);
}

export function getShowtimeTierPrices(
  format: ScreenFormat,
  basePriceInr: number,
  theaterId: string,
  timeLabel: string,
): Record<SeatTier, number> {
  const formatAdder = format === 'IMAX' ? 110 : format === '3D' ? 60 : 0;
  const timeAdder =
    timeLabel === '10:15 AM'
      ? -20
      : timeLabel === '07:15 PM'
      ? 30
      : timeLabel === '04:45 PM'
      ? 10
      : 0;
  const theaterVariance = (hashSeed(theaterId) % 3) * 20; // ₹0, ₹20, or ₹40 venue tier

  const silver = roundToNearestTen(basePriceInr + formatAdder + timeAdder + theaterVariance);
  const gold = roundToNearestTen(silver + (format === 'IMAX' ? 100 : 70));
  const recliner = roundToNearestTen(gold + (format === 'IMAX' ? 170 : 130));

  return { recliner, gold, silver };
}

export function getScreenMeta(
  theaterId: string,
  movieId: string,
  format: ScreenFormat,
  slotIndex: number,
): { screenNumber: number; screenLabel: string; soundLabel: string } {
  const screenCount = 4 + (hashSeed(theaterId) % 3); // 4, 5, or 6 screens per venue
  const screenSeed = hashSeed(`${theaterId}:${movieId}:${slotIndex}`);
  const screenNumber = format === 'IMAX' ? 1 : (screenSeed % screenCount) + 1;
  const soundPool = SOUND_SPECS_BY_FORMAT[format];
  const soundLabel = soundPool[screenSeed % soundPool.length];
  return {
    screenNumber,
    screenLabel: `Screen ${screenNumber}`,
    soundLabel,
  };
}

export function getShowtimesForTheater(
  movie: MovieItem,
  theaterId: string,
  isoDate: string,
  formatFilter: 'All' | ScreenFormat,
): ShowtimeSlot[] {
  const seed = hashSeed(`${movie.id}-${theaterId}-${isoDate}`);
  const slots: ShowtimeSlot[] = BASE_SHOWTIMES.map((timeLabel, index) => {
    const format = movie.formats[(seed + index) % movie.formats.length];
    const language = movie.languages[(seed + index) % movie.languages.length];
    const availRoll = (seed + index * 17) % 10;
    const availability: ShowtimeSlot['availability'] =
      availRoll === 0 ? 'limited' : availRoll <= 2 ? 'fast' : 'available';
    const { screenNumber, screenLabel, soundLabel } = getScreenMeta(
      theaterId,
      movie.id,
      format,
      index,
    );
    const tierPrices = getShowtimeTierPrices(format, movie.basePriceInr, theaterId, timeLabel);
    const minPriceInr = Math.min(tierPrices.silver, tierPrices.gold, tierPrices.recliner);

    return {
      id: `${theaterId}_${isoDate}_${index}`,
      timeLabel,
      format,
      language,
      availability,
      screenNumber,
      screenLabel,
      soundLabel,
      tierPrices,
      minPriceInr,
    };
  });

  if (formatFilter === 'All') return slots;
  return slots.filter((slot) => slot.format === formatFilter);
}

export function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function loadBookedTickets(): ConfirmedTicket[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TICKETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ConfirmedTicket[]) : [];
  } catch {
    return [];
  }
}

export function saveBookedTickets(tickets: ConfirmedTicket[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

export function getPreviouslyBookedSeatIds(
  tickets: ConfirmedTicket[],
  movieId: string,
  theaterId: string,
  showDateIso: string,
  showTimeLabel: string,
): string[] {
  const seats: string[] = [];
  for (const ticket of tickets) {
    if (
      ticket.movieId === movieId &&
      ticket.theaterId === theaterId &&
      ticket.showDateIso === showDateIso &&
      ticket.showTimeLabel === showTimeLabel
    ) {
      seats.push(...ticket.seatIds);
    }
  }
  return Array.from(new Set(seats));
}
