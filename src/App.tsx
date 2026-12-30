import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ChevronDown,
  CreditCard,
  Crown,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Ticket,
} from 'lucide-react';
import { EarningsView } from './components/EarningsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LocationPickerModal } from './components/LocationPickerModal';
import { MoviesHomeView } from './components/MoviesHomeView';
import { MyTicketsView } from './components/MyTicketsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PaymentModeView } from './components/PaymentModeView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SeatSelectionView } from './components/SeatSelectionView';
import { ShowtimesView } from './components/ShowtimesView';
import { TheaterMoviesModal } from './components/TheaterMoviesModal';
import { UnifiedSearchBar } from './components/UnifiedSearchBar';
import { useCityResolver } from './hooks/useCityResolver';
import { useNearbyTheaters } from './hooks/useNearbyTheaters';
import {
  getPreviouslyBookedSeatIds,
  loadBookedTickets,
  saveBookedTickets,
} from './lib/booking';
import {
  loadAllBookingsForOwner,
  loadCloudTickets,
  mergeTicketsByRef,
  saveTicketToCloud,
} from './lib/cloudBookings';
import { auth, googleProvider } from './lib/firebase';
import { DEFAULT_THEATER_RADIUS_METERS } from './lib/locations';
import { NOW_SHOWING_MOVIES } from './lib/movies';
import {
  deleteOwnerBankFromCloud,
  isVerifiedAppOwner,
  loadOwnerBankFromCloud,
  loadPlatformPricingFromCloud,
  saveOwnerBankToCloud,
  savePlatformPricingToCloud,
  updateBookingPayoutStatusInCloud,
  type OwnerBankDetails,
} from './lib/ownerConfig';
import {
  loadPartnerSettings,
  savePartnerSettings,
  type PartnerSettings,
} from './lib/partnerProfit';
import type {
  AppScreen,
  BookingSelection,
  ConfirmedTicket,
  MovieItem,
  SeatDefinition,
  ShowDateOption,
  ShowtimeSlot,
  TheaterPlace,
  UserLocation,
} from './lib/types';

const LOCATION_STORAGE_KEY = 'movie_pay_user_location_v1';

function loadSavedLocation(): UserLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserLocation;
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lng === 'number' &&
      typeof parsed?.label === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveLocation(loc: UserLocation | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!loc) {
      window.localStorage.removeItem(LOCATION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
    }
  } catch {
    // Ignore storage errors
  }
}

interface BookingShellProps {
  hasMapsKey: boolean;
}

function BookingShell({ hasMapsKey }: BookingShellProps) {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<UserLocation | null>(() => loadSavedLocation());
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [selectedMovie, setSelectedMovie] = useState<MovieItem | null>(null);
  const [preferredTheaterId, setPreferredTheaterId] = useState<string | null>(null);
  const [selectedTheater, setSelectedTheater] = useState<TheaterPlace | null>(null);
  const [selectedDate, setSelectedDate] = useState<ShowDateOption | null>(null);
  const [selectedShowtime, setSelectedShowtime] = useState<ShowtimeSlot | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<SeatDefinition[]>([]);
  const [standalonePayment, setStandalonePayment] = useState(false);

  const [tickets, setTickets] = useState<ConfirmedTicket[]>(() => loadBookedTickets());
  const [partnerSettings, setPartnerSettings] = useState<PartnerSettings>(() =>
    loadPartnerSettings(),
  );
  const [searchedTheater, setSearchedTheater] = useState<TheaterPlace | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [ownerBankDetails, setOwnerBankDetails] = useState<OwnerBankDetails | null>(null);
  const [ownerBankLoading, setOwnerBankLoading] = useState(false);
  const [ownerBookings, setOwnerBookings] = useState<ConfirmedTicket[]>([]);
  const [ownerBookingsLoading, setOwnerBookingsLoading] = useState(false);

  const isOwner = isVerifiedAppOwner(authUser);

  const handleUpdatePartnerSettings = useCallback((next: PartnerSettings) => {
    setPartnerSettings(next);
    savePartnerSettings(next);
  }, []);

  const handleSavePricingToCloud = useCallback(async (next: PartnerSettings) => {
    setPartnerSettings(next);
    savePartnerSettings(next);
    await savePlatformPricingToCloud(next);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load non-PII live commission & handling fee published by the app owner
  useEffect(() => {
    let active = true;
    loadPlatformPricingFromCloud().then((cloudPricing) => {
      if (!active || !cloudPricing) return;
      setPartnerSettings((prev) => ({
        ...prev,
        commissionRatePct: cloudPricing.commissionRatePct,
        feePerSeatInr: cloudPricing.feePerSeatInr,
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  const authUid = authUser?.uid;
  useEffect(() => {
    if (!authReady || !authUid) return;
    let active = true;
    loadCloudTickets()
      .then((cloud) => {
        if (!active) return;
        setTickets((prev) => {
          const merged = mergeTicketsByRef(cloud, prev);
          saveBookedTickets(merged);
          return merged;
        });
      })
      .catch(() => {
        // Error already logged by handleFirestoreError; keep local tickets usable
      });
    return () => {
      active = false;
    };
  }, [authReady, authUid]);

  const refreshOwnerBookings = useCallback(async () => {
    if (!isOwner) return;
    setOwnerBookingsLoading(true);
    try {
      const all = await loadAllBookingsForOwner();
      setOwnerBookings((prev) => mergeTicketsByRef(all, prev));
    } catch {
      // Logged by handleFirestoreError
    } finally {
      setOwnerBookingsLoading(false);
    }
  }, [isOwner]);

  // Load private owner bank vault and all customer bookings exclusively for the verified creator
  useEffect(() => {
    if (!authReady || !isOwner) {
      setOwnerBankDetails(null);
      setOwnerBookings([]);
      setOwnerBankLoading(false);
      setOwnerBookingsLoading(false);
      return;
    }

    let active = true;
    setOwnerBankLoading(true);
    loadOwnerBankFromCloud()
      .then((bank) => {
        if (!active) return;
        setOwnerBankDetails(bank);
      })
      .catch(() => {
        // Logged by handleFirestoreError
      })
      .finally(() => {
        if (active) setOwnerBankLoading(false);
      });

    setOwnerBookingsLoading(true);
    loadAllBookingsForOwner()
      .then((all) => {
        if (!active) return;
        setOwnerBookings(all);
      })
      .catch(() => {
        // Logged by handleFirestoreError
      })
      .finally(() => {
        if (active) setOwnerBookingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, isOwner]);

  const handleSaveOwnerBank = useCallback(async (details: OwnerBankDetails) => {
    await saveOwnerBankToCloud(details);
    setOwnerBankDetails({ ...details, updatedAtIso: new Date().toISOString() });
  }, []);

  const handleDeleteOwnerBank = useCallback(async () => {
    await deleteOwnerBankFromCloud();
    setOwnerBankDetails(null);
  }, []);

  const handleToggleBookingPayoutStatus = useCallback(
    async (bookingId: string, nextStatus: 'pending' | 'settled') => {
      await updateBookingPayoutStatusInCloud(bookingId, nextStatus);
      setOwnerBookings((prev) =>
        prev.map((t) =>
          t.bookingId === bookingId ? { ...t, payoutStatus: nextStatus } : t,
        ),
      );
      setTickets((prev) => {
        const next = prev.map((t) =>
          t.bookingId === bookingId ? { ...t, payoutStatus: nextStatus } : t,
        );
        saveBookedTickets(next);
        return next;
      });
    },
    [],
  );

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      // Popup closed or blocked
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setOwnerBankDetails(null);
      setOwnerBookings([]);
      if (screen === 'earnings') {
        setScreen('home');
      }
    } catch {
      // Ignore sign-out errors
    }
  };

  const [radiusMeters, setRadiusMeters] = useState<number>(DEFAULT_THEATER_RADIUS_METERS);
  const { resolvingCity, cityError, resolveCity, clearCityError } = useCityResolver();

  const {
    theaters,
    loading: theatersLoading,
    error: theatersError,
    retry: retryTheaters,
  } = useNearbyTheaters(hasMapsKey ? userLocation : null, radiusMeters);

  const handleSelectLocation = useCallback((loc: UserLocation) => {
    setUserLocation(loc);
    saveLocation(loc);
    setGeoError(null);
    clearCityError();
  }, [clearCityError]);

  const handleQuickCitySelect = useCallback(
    async (cityName: string) => {
      const resolved = await resolveCity(cityName);
      if (resolved) {
        handleSelectLocation(resolved);
      }
    },
    [resolveCity, handleSelectLocation],
  );

  const handleUseGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser. Search your city instead.');
      setLocationModalOpen(true);
      return;
    }

    setGeoLoading(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLoc: UserLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: 'Live GPS Location',
          source: 'gps',
        };
        handleSelectLocation(nextLoc);
        setGeoLoading(false);
        setLocationModalOpen(false);
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. Enable GPS in your browser or search your city below.',
          );
        } else {
          setGeoError('Could not detect GPS location right now. Try searching your city instead.');
        }
        setLocationModalOpen(true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, [handleSelectLocation]);

  const handleSelectMovie = (movie: MovieItem, theater?: TheaterPlace) => {
    setSelectedMovie(movie);
    setPreferredTheaterId(theater?.id ?? null);
    setSelectedSeats([]);
    setStandalonePayment(false);
    setScreen('showtimes');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectShowtime = (
    theater: TheaterPlace,
    showDate: ShowDateOption,
    showtime: ShowtimeSlot,
  ) => {
    setSelectedTheater(theater);
    setSelectedDate(showDate);
    setSelectedShowtime(showtime);
    setSelectedSeats([]);
    setStandalonePayment(false);
    setScreen('seats');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookFromTheater = (
    movie: MovieItem,
    theater: TheaterPlace,
    showDate: ShowDateOption,
    showtime: ShowtimeSlot,
  ) => {
    setSelectedMovie(movie);
    setPreferredTheaterId(theater.id);
    setSelectedTheater(theater);
    setSelectedDate(showDate);
    setSelectedShowtime(showtime);
    setSelectedSeats([]);
    setStandalonePayment(false);
    setSearchedTheater(null);
    setScreen('seats');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSearchedTheater = useCallback(
    (theater: TheaterPlace) => {
      handleSelectLocation({
        lat: theater.location.lat,
        lng: theater.location.lng,
        label: theater.name,
        source: 'search',
      });
      setSearchedTheater(theater);
    },
    [handleSelectLocation],
  );

  const handleProceedToPay = (seats: SeatDefinition[]) => {
    setSelectedSeats(seats);
    setStandalonePayment(false);
    setScreen('payment');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenQuickPay = () => {
    setStandalonePayment(true);
    setSelectedSeats([]);
    setScreen('payment');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePaymentSuccess = (ticket: ConfirmedTicket | null) => {
    if (!ticket) return;
    setTickets((prev) => {
      const next = [ticket, ...prev];
      saveBookedTickets(next);
      return next;
    });
    if (auth.currentUser) {
      saveTicketToCloud(ticket).catch(() => {
        // Already logged via handleFirestoreError; ticket remains saved locally
      });
    }
  };

  const goHome = () => {
    setScreen('home');
    setStandalonePayment(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeBooking: BookingSelection | null =
    !standalonePayment &&
    selectedMovie &&
    selectedTheater &&
    selectedDate &&
    selectedShowtime &&
    selectedSeats.length > 0
      ? {
          movie: selectedMovie,
          theater: selectedTheater,
          showDate: selectedDate,
          showtime: selectedShowtime,
          seats: selectedSeats,
        }
      : null;

  const previouslyBookedSeatIds =
    selectedMovie && selectedTheater && selectedDate && selectedShowtime
      ? getPreviouslyBookedSeatIds(
          tickets,
          selectedMovie.id,
          selectedTheater.id,
          selectedDate.isoDate,
          selectedShowtime.timeLabel,
        )
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-slate-900">
      {/* Top Cinema Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/10 bg-[#0B0E13] text-white shadow-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
          >
            <img
              src="/icons/app-icon.png"
              alt="Movie Pay logo"
              className="h-9 w-9 rounded-lg object-cover ring-1 ring-white/15"
            />
            <div className="leading-tight hidden sm:block">
              <span className="block text-sm font-extrabold tracking-tight text-white">
                Movie <span className="text-amber-400">Pay</span>
              </span>
              <span className="block text-[10px] font-medium text-slate-400">
                Live Ticket Counter
              </span>
            </div>
          </button>

          {/* Unified Movie + Theater Search Bar */}
          <div className="flex-1 max-w-md hidden md:block">
            <UnifiedSearchBar
              movies={NOW_SHOWING_MOVIES}
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
              }}
              onSelectMovie={(movie) => handleSelectMovie(movie)}
              onSelectTheater={handleSelectSearchedTheater}
              variant="header"
            />
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer max-w-[165px]"
              aria-label="Choose live location"
            >
              <MapPin className="h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {userLocation ? userLocation.label : 'Detect Location'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleOpenQuickPay}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                screen === 'payment'
                  ? 'bg-rose-600 text-white'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Pay</span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => setScreen('earnings')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  screen === 'earnings'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                }`}
                aria-label="Owner Commission and Bank Portal"
              >
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Owner</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setScreen('tickets')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                screen === 'tickets'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
              }`}
            >
              <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">My Tickets</span>
              {tickets.length > 0 && (
                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {tickets.length}
                </span>
              )}
            </button>

            <PWAInstallButton
              compact
              className="!border-white/15 !bg-white/10 !text-white hover:!bg-white/20 !py-1.5 !px-2.5 hidden lg:inline-flex"
            />

            {authReady && (
              authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={`Signed in as ${authUser.email ?? 'User'} — click to sign out`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="hidden md:inline max-w-[90px] truncate">
                    {authUser.displayName?.split(' ')[0] ?? 'Account'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400 hover:text-slate-950 transition-colors cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Sign In</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!hasMapsKey && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900">
            Google Maps API key is missing. Live nearby theater search requires{' '}
            <code className="font-mono font-semibold">VITE_GOOGLE_MAPS_API_KEY</code>.
          </div>
        )}

        {screen === 'home' && (
          <MoviesHomeView
            movies={NOW_SHOWING_MOVIES}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            userLocation={userLocation}
            theaters={theaters}
            theatersLoading={theatersLoading}
            theatersError={theatersError}
            radiusMeters={radiusMeters}
            onRadiusChange={setRadiusMeters}
            resolvingCity={resolvingCity}
            cityError={cityError}
            onQuickCitySelect={(city) => void handleQuickCitySelect(city)}
            geoLoading={geoLoading}
            onRetryTheaters={retryTheaters}
            onOpenLocationPicker={() => setLocationModalOpen(true)}
            onUseGps={handleUseGps}
            onSelectMovie={handleSelectMovie}
            onSelectSearchedTheater={handleSelectSearchedTheater}
            onBookFromTheater={handleBookFromTheater}
            onQuickPay={handleOpenQuickPay}
          />
        )}

        {screen === 'showtimes' && selectedMovie && (
          <ShowtimesView
            movie={selectedMovie}
            userLocation={userLocation}
            theaters={theaters}
            theatersLoading={theatersLoading}
            theatersError={theatersError}
            radiusMeters={radiusMeters}
            onRadiusChange={setRadiusMeters}
            resolvingCity={resolvingCity}
            cityError={cityError}
            onQuickCitySelect={(city) => void handleQuickCitySelect(city)}
            geoLoading={geoLoading}
            preferredTheaterId={preferredTheaterId}
            onRetryTheaters={retryTheaters}
            onUseGps={handleUseGps}
            onOpenLocationPicker={() => setLocationModalOpen(true)}
            onBack={goHome}
            onSelectShowtime={handleSelectShowtime}
          />
        )}

        {screen === 'seats' &&
          selectedMovie &&
          selectedTheater &&
          selectedDate &&
          selectedShowtime && (
            <SeatSelectionView
              movie={selectedMovie}
              theater={selectedTheater}
              showDate={selectedDate}
              showtime={selectedShowtime}
              previouslyBookedSeatIds={previouslyBookedSeatIds}
              initialSelectedSeats={selectedSeats}
              feePerSeatInr={partnerSettings.feePerSeatInr}
              commissionRatePct={partnerSettings.commissionRatePct}
              onBack={() => setScreen('showtimes')}
              onProceedToPay={handleProceedToPay}
            />
          )}

        {screen === 'payment' && (
          <PaymentModeView
            booking={activeBooking}
            feePerSeatInr={partnerSettings.feePerSeatInr}
            commissionRatePct={partnerSettings.commissionRatePct}
            onPaymentSuccess={handlePaymentSuccess}
            onBack={() => (activeBooking ? setScreen('seats') : goHome())}
            onBrowseMovies={goHome}
            onViewTickets={() => setScreen('tickets')}
            onViewEarnings={isOwner ? () => setScreen('earnings') : undefined}
          />
        )}

        {screen === 'tickets' && (
          <MyTicketsView
            tickets={tickets}
            onBrowseMovies={goHome}
            onViewEarnings={isOwner ? () => setScreen('earnings') : undefined}
          />
        )}

        {screen === 'earnings' && (
          <EarningsView
            isOwner={isOwner}
            signedInEmail={authUser?.email ?? null}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            tickets={isOwner ? mergeTicketsByRef(ownerBookings, tickets) : []}
            bookingsLoading={ownerBookingsLoading}
            onRefreshBookings={() => void refreshOwnerBookings()}
            onTogglePayoutStatus={handleToggleBookingPayoutStatus}
            settings={partnerSettings}
            onUpdateSettings={handleUpdatePartnerSettings}
            onSavePricingToCloud={handleSavePricingToCloud}
            bankDetails={ownerBankDetails}
            bankLoading={ownerBankLoading}
            onSaveBank={handleSaveOwnerBank}
            onDeleteBank={handleDeleteOwnerBank}
            onBrowseMovies={goHome}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 px-4">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            Movie Pay — Live-Location Movie Ticket Counter · Nearby cinemas powered by Google Maps Platform
          </p>
          <button
            type="button"
            onClick={() => {
              setScreen('earnings');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            {isOwner ? (
              <Crown className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{isOwner ? 'Owner Portal' : 'Owner Login'}</span>
          </button>
        </div>
      </footer>

      <LocationPickerModal
        open={locationModalOpen}
        currentLocation={userLocation}
        geoLoading={geoLoading}
        geoError={geoError}
        onUseGps={handleUseGps}
        onSelectLocation={handleSelectLocation}
        onClose={() => setLocationModalOpen(false)}
      />

      <TheaterMoviesModal
        theater={searchedTheater}
        movies={NOW_SHOWING_MOVIES}
        onClose={() => setSearchedTheater(null)}
        onSelectShowtime={(movie, theater, showDate, showtime) => {
          setSearchedTheater(null);
          handleBookFromTheater(movie, theater, showDate, showtime);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  return (
    <ErrorBoundary>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {apiKey ? (
        <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
          <BookingShell hasMapsKey />
        </APIProvider>
      ) : (
        <BookingShell hasMapsKey={false} />
      )}
    </ErrorBoundary>
  );
}
