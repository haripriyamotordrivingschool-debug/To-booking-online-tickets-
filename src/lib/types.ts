export type PosterKey =
  | 'mysaa'
  | 'dhada'
  | 'deccan_epic'
  | 'mass_action'
  | 'family_drama'
  | 'train_chase'
  | 'court_thriller'
  | 'scifi_hero'
  | 'village_mass'
  | 'rom_com';

export type MovieLanguage = 'Telugu' | 'Hindi' | 'Tamil' | 'Malayalam' | 'English';

export type ScreenFormat = '2D' | '3D' | 'IMAX';

export type SeatTier = 'recliner' | 'gold' | 'silver';

export type PaymentMethod = 'upi' | 'card' | 'netbanking';

export type PaymentStatus = 'idle' | 'processing' | 'paid';

export type AppScreen = 'home' | 'showtimes' | 'seats' | 'payment' | 'tickets' | 'earnings';

export interface MovieItem {
  id: string;
  title: string;
  genre: string;
  languages: MovieLanguage[];
  certification: 'U' | 'U/A' | 'A' | 'PG-13';
  runtimeMinutes: number;
  releaseLabel: string;
  formats: ScreenFormat[];
  basePriceInr: number;
  rating: string;
  votesLabel?: string;
  teluguTitle?: string;
  posterKey: PosterKey;
  synopsis: string;
  director: string;
  cast?: string;
  music?: string;
}

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'search';
}

export interface TheaterPlace {
  id: string;
  name: string;
  address: string;
  location: LatLngLiteral;
  rating: number | null;
  googleMapsUri: string | null;
  distanceKm: number | null;
}

export interface ShowDateOption {
  isoDate: string;
  dayLabel: string;
  dateNum: string;
  monthLabel: string;
}

export interface ShowtimeSlot {
  id: string;
  timeLabel: string;
  format: ScreenFormat;
  language: MovieLanguage;
  availability: 'available' | 'fast' | 'limited';
  screenNumber: number;
  screenLabel: string;
  soundLabel: string;
  tierPrices: Record<SeatTier, number>;
  minPriceInr: number;
}

export interface SeatDefinition {
  id: string;
  row: string;
  number: number;
  tier: SeatTier;
  priceInr: number;
}

export interface BookingSelection {
  movie: MovieItem;
  theater: TheaterPlace;
  showDate: ShowDateOption;
  showtime: ShowtimeSlot;
  seats: SeatDefinition[];
}

export interface ConfirmedTicket {
  bookingId: string;
  referenceId: string;
  movieId: string;
  movieTitle: string;
  posterKey: PosterKey;
  certification: string;
  language: MovieLanguage;
  format: ScreenFormat;
  theaterId: string;
  theaterName: string;
  theaterAddress: string;
  theaterMapsUri: string | null;
  screenLabel?: string;
  soundLabel?: string;
  showDateIso: string;
  showDateLabel: string;
  showTimeLabel: string;
  seatIds: string[];
  seatTierSummary?: string;
  ticketSubtotalInr: number;
  convenienceFeeInr: number;
  snackTotalInr?: number;
  snackSummary?: string;
  promoCode?: string;
  discountInr?: number;
  totalAmountInr: number;
  paymentMethod: PaymentMethod;
  paymentDetail: string;
  bookedAtIso: string;
  commissionRatePct?: number;
  commissionInr?: number;
  baseFeeInr?: number;
  payoutStatus?: 'pending' | 'settled';
  customerUid?: string;
}

export const POSTER_SRC: Record<PosterKey, string> = {
  mysaa: '/src/assets/images/poster_mysaa_1798642706367.jpg',
  dhada: '/src/assets/images/poster_dhada_1798642704541.jpg',
  deccan_epic: '/src/assets/images/poster_deccan_epic_1798638602911.jpg',
  mass_action: '/src/assets/images/poster_mass_action_1798638606165.jpg',
  family_drama: '/src/assets/images/poster_family_drama_1798638607216.jpg',
  train_chase: '/src/assets/images/poster_train_chase_1798638632240.jpg',
  court_thriller: '/src/assets/images/poster_court_thriller_1798638631721.jpg',
  scifi_hero: '/src/assets/images/poster_scifi_hero_1798638655203.jpg',
  village_mass: '/src/assets/images/poster_village_mass_1798638632334.jpg',
  rom_com: '/src/assets/images/poster_rom_com_1798638633897.jpg',
};
