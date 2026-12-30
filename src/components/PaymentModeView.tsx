import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  Popcorn,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tag,
  Ticket,
} from 'lucide-react';
import {
  CONVENIENCE_FEE_PER_SEAT_INR,
  PARTNER_COMMISSION_RATE_PCT,
  calculateTicketPricing,
  formatRuntime,
  formatSeatTierSummary,
} from '../lib/booking';
import {
  CINEMA_SNACKS,
  PROMO_OFFERS,
  calculateCheckoutTotals,
  evaluatePromoCode,
} from '../lib/checkoutExtras';
import {
  DEFAULT_TICKET_AMOUNT_INR,
  PAYMENT_BANKS,
  UPI_APPS,
  UPI_HANDLES,
  UPI_QR_EXPIRY_SECONDS,
  buildDemoQrMatrix,
  detectCardBrand,
  formatCardNumber,
  formatCountdown,
  formatExpiry,
  formatInr,
  generateBookingRef,
  getCardBrandLabel,
  getExpectedCvvLength,
  getMethodLabel,
  getPaymentDetailSummary,
  getUpiDeepLinkPreview,
  isValidUpiId,
  validatePaymentInput,
  type PaymentFormDetails,
  type UpiSubMode,
} from '../lib/payment';
import {
  downloadTicketPassPng,
  getBarcodePattern,
  ticketToPassData,
  type PrintablePassData,
} from '../lib/ticketPass';
import {
  POSTER_SRC,
  type BookingSelection,
  type ConfirmedTicket,
  type PaymentMethod,
  type PaymentStatus,
} from '../lib/types';

interface PaymentModeViewProps {
  booking: BookingSelection | null;
  feePerSeatInr?: number;
  commissionRatePct?: number;
  onPaymentSuccess: (ticket: ConfirmedTicket | null) => void;
  onBack: () => void;
  onBrowseMovies: () => void;
  onViewTickets: () => void;
  onViewEarnings?: () => void;
}

const PROCESSING_DELAY_MS = 1500;

export function PaymentModeView({
  booking,
  feePerSeatInr = CONVENIENCE_FEE_PER_SEAT_INR,
  commissionRatePct = PARTNER_COMMISSION_RATE_PCT,
  onPaymentSuccess,
  onBack,
  onBrowseMovies,
  onViewTickets,
  onViewEarnings,
}: PaymentModeViewProps) {
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [details, setDetails] = useState<PaymentFormDetails>({
    upiId: '',
    cardNumber: '',
    cardName: '',
    cardExpiry: '',
    cardCvv: '',
    bankId: 'sbi',
  });
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedTicket, setConfirmedTicket] = useState<ConfirmedTicket | null>(null);
  const [standaloneRef, setStandaloneRef] = useState<string | null>(null);
  const [downloadingPass, setDownloadingPass] = useState(false);
  const [showCvv, setShowCvv] = useState(false);
  const [upiMode, setUpiMode] = useState<UpiSubMode>('id');
  const [upiVerified, setUpiVerified] = useState(false);
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(UPI_QR_EXPIRY_SECONDS);
  const [qrNonce, setQrNonce] = useState<number>(1);
  const [snackQuantities, setSnackQuantities] = useState<Record<string, number>>({});
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [showFeeBreakdown, setShowFeeBreakdown] = useState(true);
  const timerRef = useRef<number | null>(null);
  const upiInputRef = useRef<HTMLInputElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const pricing = booking
    ? calculateTicketPricing(booking.seats, {
        feePerSeatInr,
        commissionRatePct,
      })
    : {
        subtotalInr: DEFAULT_TICKET_AMOUNT_INR,
        baseFeeInr: 0,
        gstOnFeeInr: 0,
        convenienceFeeInr: 0,
        partnerCommissionInr: Math.round(
          (DEFAULT_TICKET_AMOUNT_INR * commissionRatePct) / 100,
        ),
        theatreNetPayoutInr:
          DEFAULT_TICKET_AMOUNT_INR -
          Math.round((DEFAULT_TICKET_AMOUNT_INR * commissionRatePct) / 100),
        totalInr: DEFAULT_TICKET_AMOUNT_INR,
      };

  const checkoutTotals = calculateCheckoutTotals({
    ticketSubtotalInr: pricing.subtotalInr,
    convenienceFeeInr: pricing.convenienceFeeInr,
    snackQuantities,
    appliedPromoCode,
  });

  const totalAmountInr = checkoutTotals.totalInr;
  const qrSeed = `moviepay-${totalAmountInr}-${booking?.movie.id ?? 'counter'}-${qrNonce}`;
  const upiDeepLinkPreview = getUpiDeepLinkPreview(
    totalAmountInr,
    booking ? booking.movie.id.toUpperCase() : 'COUNTER',
  );

  // Live 5:00 countdown timer when Scan UPI QR tab is active
  useEffect(() => {
    if (method !== 'upi' || upiMode !== 'qr' || paymentStatus !== 'idle') {
      return;
    }
    const interval = window.setInterval(() => {
      setQrSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [method, upiMode, paymentStatus, qrNonce]);

  // Draw deterministic QR-style preview matrix onto canvas
  useEffect(() => {
    if (method !== 'upi' || upiMode !== 'qr' || paymentStatus !== 'idle') {
      return;
    }
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const matrix = buildDemoQrMatrix(qrSeed, 21);
    const size = matrix.length;
    const pad = 10;
    const cell = Math.floor((canvas.width - pad * 2) / size);
    const offset = Math.floor((canvas.width - cell * size) / 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0F172A';
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (matrix[r][c]) {
          ctx.fillRect(offset + c * cell, offset + r * cell, cell, cell);
        }
      }
    }
  }, [method, upiMode, paymentStatus, qrSeed]);

  const handleRefreshQr = () => {
    setQrNonce((prev) => prev + 1);
    setQrSecondsLeft(UPI_QR_EXPIRY_SECONDS);
    setErrorMessage(null);
  };

  const updateSnackQty = (snackId: string, delta: number) => {
    setSnackQuantities((prev) => {
      const next = Math.max(0, Math.min(10, (prev[snackId] ?? 0) + delta));
      return { ...prev, [snackId]: next };
    });
  };

  const handleApplyPromo = (codeOverride?: string) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    const res = evaluatePromoCode(code, pricing.subtotalInr + checkoutTotals.snackTotalInr);
    if (res.error) {
      setPromoMessage(res.error);
      setAppliedPromoCode(null);
      return;
    }
    setPromoInput(code);
    setAppliedPromoCode(code);
    setPromoMessage(`Applied ${code}: saved ${formatInr(res.discountInr)}!`);
  };

  const handleRemovePromo = () => {
    setAppliedPromoCode(null);
    setPromoMessage(null);
    setPromoInput('');
  };

  const handleMethodChange = (nextMethod: PaymentMethod) => {
    if (paymentStatus === 'processing') return;
    setMethod(nextMethod);
    setErrorMessage(null);
  };

  const cardBrand = detectCardBrand(details.cardNumber);
  const cardBrandLabel = getCardBrandLabel(cardBrand);
  const expectedCvvLength = getExpectedCvvLength(cardBrand);

  const applyUpiHandle = (handle: string) => {
    setErrorMessage(null);
    setUpiVerified(false);
    setDetails((prev) => {
      const current = prev.upiId.trim();
      const base = current.includes('@') ? current.split('@')[0] : current;
      return {
        ...prev,
        upiId: `${base || 'example'}${handle}`,
      };
    });
    upiInputRef.current?.focus();
  };

  const handleVerifyUpi = () => {
    if (!isValidUpiId(details.upiId)) {
      setUpiVerified(false);
      setErrorMessage('Enter a valid UPI ID format (for example, example@ybl).');
      return;
    }
    setErrorMessage(null);
    setUpiVerified(true);
  };

  const handlePay = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (paymentStatus !== 'idle') return;

    if (method === 'upi' && upiMode === 'qr' && qrSecondsLeft <= 0) {
      setErrorMessage('This demo QR code has expired. Tap Refresh QR to generate a new one.');
      return;
    }

    const validationError = validatePaymentInput(method, details, totalAmountInr, new Date(), upiMode);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    setPaymentStatus('processing');

    timerRef.current = window.setTimeout(() => {
      const now = new Date();
      const referenceId = generateBookingRef(now);
      const paymentDetail = getPaymentDetailSummary(method, details, upiMode);

      if (booking) {
        const ticket: ConfirmedTicket = {
          bookingId: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          referenceId,
          movieId: booking.movie.id,
          movieTitle: booking.movie.title,
          posterKey: booking.movie.posterKey,
          certification: booking.movie.certification,
          language: booking.showtime.language,
          format: booking.showtime.format,
          theaterId: booking.theater.id,
          theaterName: booking.theater.name,
          theaterAddress: booking.theater.address,
          theaterMapsUri: booking.theater.googleMapsUri,
          screenLabel: booking.showtime.screenLabel,
          soundLabel: booking.showtime.soundLabel,
          showDateIso: booking.showDate.isoDate,
          showDateLabel: `${booking.showDate.dayLabel}, ${booking.showDate.dateNum} ${booking.showDate.monthLabel}`,
          showTimeLabel: booking.showtime.timeLabel,
          seatIds: booking.seats.map((s) => s.id),
          seatTierSummary: formatSeatTierSummary(booking.seats),
          ticketSubtotalInr: pricing.subtotalInr,
          convenienceFeeInr: pricing.convenienceFeeInr,
          snackTotalInr: checkoutTotals.snackTotalInr || undefined,
          snackSummary: checkoutTotals.snackSummary || undefined,
          promoCode: checkoutTotals.promoCode ?? undefined,
          discountInr: checkoutTotals.discountInr || undefined,
          totalAmountInr: checkoutTotals.totalInr,
          paymentMethod: method,
          paymentDetail,
          bookedAtIso: now.toISOString(),
          commissionRatePct: Math.max(0, Math.min(25, Math.round(commissionRatePct))),
          commissionInr: pricing.partnerCommissionInr,
          baseFeeInr: pricing.baseFeeInr,
          payoutStatus: 'pending',
        };
        setConfirmedTicket(ticket);
        onPaymentSuccess(ticket);
      } else {
        setStandaloneRef(referenceId);
        onPaymentSuccess(null);
      }

      setPaymentStatus('paid');
      timerRef.current = null;
    }, PROCESSING_DELAY_MS);
  };

  if (paymentStatus === 'paid') {
    const receiptRef = confirmedTicket?.referenceId ?? standaloneRef ?? generateBookingRef();
    const passData: PrintablePassData = confirmedTicket
      ? ticketToPassData(confirmedTicket)
      : {
          referenceId: receiptRef,
          movieTitle: 'Movie Pay Counter Pass',
          theaterName: 'Box Office Counter Settlement',
          showDateLabel: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          showTimeLabel: 'Instant Pass',
          seatIds: [],
          totalAmountInr,
          paymentMethod: method,
          paymentDetail: getPaymentDetailSummary(method, details, upiMode),
        };
    const barcodeBars = getBarcodePattern(receiptRef, 36);

    const handleDownloadPass = async () => {
      setDownloadingPass(true);
      try {
        await downloadTicketPassPng(passData);
      } finally {
        setDownloadingPass(false);
      }
    };

    const handlePrintPass = () => {
      window.print();
    };

    return (
      <section className="mx-auto max-w-3xl px-4 sm:px-6 py-10 print:py-0 print:px-0">
        <div
          role="status"
          aria-live="polite"
          className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm print:shadow-none print:border-slate-300"
        >
          <div className="bg-emerald-600 px-6 py-7 text-white text-center print:bg-[#0B0E13]">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
              <CheckCircle2 className="h-8 w-8 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Payment Successful!</h1>
            <p className="mt-1.5 text-sm text-emerald-50">
              Your movie tickets are confirmed.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {confirmedTicket ? (
              <div className="flex flex-col sm:flex-row gap-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <img
                  src={POSTER_SRC[confirmedTicket.posterKey] ?? POSTER_SRC.deccan_epic}
                  alt={`${confirmedTicket.movieTitle} poster`}
                  className="h-36 w-24 shrink-0 rounded-lg object-cover shadow-sm"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {confirmedTicket.movieTitle}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {confirmedTicket.language} · {confirmedTicket.format} · {confirmedTicket.certification}
                    </p>
                  </div>
                  <div className="flex items-start gap-1.5 text-sm text-slate-700">
                    <MapPin className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-900">{confirmedTicket.theaterName}</p>
                      {confirmedTicket.theaterAddress && (
                        <p className="text-xs text-slate-600">{confirmedTicket.theaterAddress}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-slate-700">
                    {confirmedTicket.screenLabel && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        {confirmedTicket.screenLabel}
                        {confirmedTicket.soundLabel ? ` · ${confirmedTicket.soundLabel}` : ''}
                      </span>
                    )}
                    <span>
                      Show: <strong className="text-slate-900">{confirmedTicket.showDateLabel} · {confirmedTicket.showTimeLabel}</strong>
                    </span>
                    <span>
                      Seats:{' '}
                      <strong className="font-mono text-slate-900">
                        {confirmedTicket.seatIds.join(', ')}
                      </strong>
                      {confirmedTicket.seatTierSummary && (
                        <span className="ml-1 text-slate-500">
                          ({confirmedTicket.seatTierSummary})
                        </span>
                      )}
                    </span>
                  </div>
                  {(confirmedTicket.snackSummary || confirmedTicket.promoCode) && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] pt-0.5">
                      {confirmedTicket.snackSummary && (
                        <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 font-medium text-amber-900">
                          {confirmedTicket.snackSummary}
                        </span>
                      )}
                      {confirmedTicket.promoCode && (confirmedTicket.discountInr ?? 0) > 0 && (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                          {confirmedTicket.promoCode} (−{formatInr(confirmedTicket.discountInr ?? 0)})
                        </span>
                      )}
                    </div>
                  )}
                  {confirmedTicket.theaterMapsUri && (
                    <a
                      href={confirmedTicket.theaterMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 print:hidden"
                    >
                      <span>Open theater in Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                Counter payment of <strong className="tabular-nums">{formatInr(totalAmountInr)}</strong> has been confirmed for your movie tickets.
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-dashed border-slate-300 p-4">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm flex-1">
                <div>
                  <dt className="text-xs text-slate-500">Booking Reference</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900">{receiptRef}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Amount Paid</dt>
                  <dd className="mt-0.5 font-bold text-emerald-700 tabular-nums">
                    {formatInr(totalAmountInr)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Payment Mode</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{getMethodLabel(method)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Paid Via</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 truncate">
                    {confirmedTicket?.paymentDetail ?? getPaymentDetailSummary(method, details, upiMode)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col items-center justify-center shrink-0 pt-2 sm:pt-0 sm:pl-4 sm:border-l border-slate-200">
                <div className="flex items-stretch h-12 gap-[2px]" aria-hidden="true">
                  {barcodeBars.map((barW, idx) => {
                    const widthClass = barW >= 4 ? 'w-1' : barW === 2 ? 'w-0.5' : 'w-px';
                    return (
                      <span
                        key={idx}
                        className={`${widthClass} ${idx % 2 === 0 ? 'bg-slate-900' : 'bg-transparent'}`}
                      />
                    );
                  })}
                </div>
                <span className="mt-1 font-mono text-[10px] tracking-wider text-slate-500">
                  SHOW AT ENTRANCE
                </span>
              </div>
            </div>

            {/* Download / Print Pass Actions */}
            <div className="flex flex-col sm:flex-row gap-3 print:hidden">
              <button
                type="button"
                onClick={() => void handleDownloadPass()}
                disabled={downloadingPass}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
              >
                {downloadingPass ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 text-rose-600" aria-hidden="true" />
                )}
                <span>{downloadingPass ? 'Preparing Pass…' : 'Download Pass'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPass}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span>Print Ticket Pass</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 print:hidden">
              {confirmedTicket && (
                <button
                  type="button"
                  onClick={onViewTickets}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>View My Tickets</span>
                </button>
              )}
              <button
                type="button"
                onClick={onBrowseMovies}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                <span>Book More Movies</span>
              </button>
            </div>
            {onViewEarnings && (
              <div className="text-center print:hidden">
                <button
                  type="button"
                  onClick={onViewEarnings}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                >
                  View your profit & commission earned on this booking →
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          disabled={paymentStatus === 'processing'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{booking ? 'Back to seats' : 'Back to movies'}</span>
        </button>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>Secure Ticket Checkout</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Payment Mode Form */}
        <form
          onSubmit={handlePay}
          className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
          noValidate
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Payment Mode</h1>
            <p className="mt-1 text-sm text-slate-500">
              Choose UPI, Card, or Net Banking to confirm your booking.
            </p>
          </div>

          {/* Method Tabs */}
          <div
            role="radiogroup"
            aria-label="Select payment mode"
            className="grid grid-cols-3 gap-3"
          >
            {(
              [
                { id: 'upi', label: 'UPI / Paytm', icon: Smartphone, hint: 'Paytm / GPay / PhonePe' },
                { id: 'card', label: 'Card', icon: CreditCard, hint: 'Debit / Credit' },
                { id: 'netbanking', label: 'Net Banking', icon: Building2, hint: 'Major Banks' },
              ] as const
            ).map(({ id, label, icon: Icon, hint }) => {
              const active = method === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleMethodChange(id)}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-rose-600 bg-rose-50/70 ring-1 ring-rose-600'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${active ? 'text-rose-600' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`mt-2 text-sm font-semibold ${
                      active ? 'text-slate-900' : 'text-slate-800'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="text-[11px] text-slate-500">{hint}</span>
                </button>
              );
            })}
          </div>

          {/* Dynamic Payment Inputs */}
          {method === 'upi' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              {/* BookMyShow-style UPI sub-mode toggle */}
              <div
                role="tablist"
                aria-label="UPI payment options"
                className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-200/80 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={upiMode === 'id'}
                  onClick={() => {
                    setUpiMode('id');
                    setErrorMessage(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    upiMode === 'id'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>UPI ID / App</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={upiMode === 'qr'}
                  onClick={() => {
                    setUpiMode('qr');
                    setErrorMessage(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    upiMode === 'qr'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Scan UPI QR</span>
                </button>
              </div>

              {upiMode === 'id' ? (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Quick Select UPI App
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {UPI_APPS.map((app) => {
                        const activeHandle = details.upiId.trim().toLowerCase().endsWith(app.handle);
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => applyUpiHandle(app.handle)}
                            className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold transition-colors cursor-pointer ${
                              activeHandle
                                ? 'border-rose-600 bg-rose-50 text-rose-700'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
                            }`}
                          >
                            {app.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="upi-id-input"
                        className="block text-sm font-medium text-slate-800"
                      >
                        UPI ID
                      </label>
                      {upiVerified && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        ref={upiInputRef}
                        id="upi-id-input"
                        type="text"
                        inputMode="email"
                        autoComplete="off"
                        value={details.upiId}
                        onChange={(e) => {
                          setDetails((prev) => ({ ...prev, upiId: e.target.value }));
                          setErrorMessage(null);
                          setUpiVerified(false);
                        }}
                        placeholder="example@ybl"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyUpi}
                        className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
                      >
                        Verify
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Enter your VPA linked to PhonePe, Google Pay, Paytm, or BHIM.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {UPI_HANDLES.map((handle) => (
                      <button
                        key={handle}
                        type="button"
                        onClick={() => applyUpiHandle(handle)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-900 hover:text-slate-900 cursor-pointer"
                      >
                        {handle}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="relative shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                      <canvas
                        ref={qrCanvasRef}
                        width={168}
                        height={168}
                        aria-label="Demo UPI QR code preview"
                        className={`block h-[168px] w-[168px] ${
                          qrSecondsLeft === 0 ? 'opacity-20' : ''
                        }`}
                      />
                      {qrSecondsLeft === 0 && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-white/80 p-2 text-center">
                          <p className="text-xs font-bold text-slate-900">QR Expired</p>
                          <button
                            type="button"
                            onClick={handleRefreshQr}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>Refresh QR</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                          Demo QR Preview
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-700">
                          <Clock className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          <span>{formatCountdown(qrSecondsLeft)}</span>
                        </span>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Amount Payable</p>
                        <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                          {formatInr(totalAmountInr)}
                        </p>
                      </div>

                      <div className="text-xs text-slate-600">
                        <p className="text-[11px] text-slate-500">Supported UPI apps</p>
                        <p className="font-semibold text-slate-900">Paytm · PhonePe · GPay · BHIM</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={handleRefreshQr}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>Regenerate QR</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-900 space-y-1">
                    <p className="font-semibold">
                      Demo QR only — no real money is debited. Connect Paytm Payment Gateway, Razorpay, or Cashfree with your merchant account for live UPI settlement.
                    </p>
                    <p className="font-mono text-[10px] text-amber-800 break-all">
                      {upiDeepLinkPreview}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {method === 'card' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="card-number-input"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Card Number (16 digits)
                  </label>
                  {cardBrandLabel && (
                    <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white">
                      {cardBrandLabel}
                    </span>
                  )}
                </div>
                <input
                  id="card-number-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={details.cardNumber}
                  onChange={(e) => {
                    setDetails((prev) => ({
                      ...prev,
                      cardNumber: formatCardNumber(e.target.value),
                    }));
                    setErrorMessage(null);
                  }}
                  placeholder="1234 5678 9012 3456"
                  maxLength={19}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 tracking-wider focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="card-name-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  Cardholder Name
                </label>
                <input
                  id="card-name-input"
                  type="text"
                  autoComplete="cc-name"
                  value={details.cardName}
                  onChange={(e) => {
                    setDetails((prev) => ({ ...prev, cardName: e.target.value }));
                    setErrorMessage(null);
                  }}
                  placeholder="Name on card"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="card-expiry-input"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Expiry Date (MM/YY)
                  </label>
                  <input
                    id="card-expiry-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    value={details.cardExpiry}
                    onChange={(e) => {
                      setDetails((prev) => ({
                        ...prev,
                        cardExpiry: formatExpiry(e.target.value),
                      }));
                      setErrorMessage(null);
                    }}
                    placeholder="08/28"
                    maxLength={5}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="card-cvv-input"
                    className="block text-sm font-medium text-slate-800"
                  >
                    CVV ({expectedCvvLength} digits)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="card-cvv-input"
                      type={showCvv ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={details.cardCvv}
                      onChange={(e) => {
                        const cvv = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setDetails((prev) => ({ ...prev, cardCvv: cvv }));
                        setErrorMessage(null);
                      }}
                      placeholder={expectedCvvLength === 4 ? '••••' : '•••'}
                      maxLength={4}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 font-mono text-sm text-slate-900 tracking-widest focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCvv((prev) => !prev)}
                      aria-label={showCvv ? 'Hide CVV' : 'Show CVV'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showCvv ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {expectedCvvLength === 4
                      ? '4-digit code on the front of your Amex card.'
                      : '3-digit security code on the back of your card.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {method === 'netbanking' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-sm font-medium text-slate-800">Select your bank</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Banks">
                {PAYMENT_BANKS.map((bank) => {
                  const selected = details.bankId === bank.id;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setDetails((prev) => ({ ...prev, bankId: bank.id }));
                        setErrorMessage(null);
                      }}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-rose-600 bg-white text-rose-700 ring-1 ring-rose-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="truncate">{bank.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={
              paymentStatus === 'processing' ||
              (method === 'upi' && upiMode === 'qr' && qrSecondsLeft === 0)
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-rose-700 transition-colors disabled:opacity-60 cursor-pointer tabular-nums"
          >
            {paymentStatus === 'processing' ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Processing...</span>
              </>
            ) : (
              <span>
                {method === 'upi' && upiMode === 'qr'
                  ? `Pay ${formatInr(totalAmountInr)} (Demo QR)`
                  : `Pay ${formatInr(totalAmountInr)}`}
              </span>
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 text-center">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Demo checkout — no real money is debited. Real Paytm payments and ticket sales require a verified merchant account and signed theatre ticketing rights.</span>
          </p>
        </form>

        {/* Right: Booking Summary */}
        <aside className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-slate-900">Booking Summary</h2>

          {booking ? (
            <>
              <div className="flex gap-4">
                <img
                  src={POSTER_SRC[booking.movie.posterKey]}
                  alt={`${booking.movie.title} poster`}
                  className="h-28 w-20 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 space-y-1">
                  <h3 className="font-bold text-slate-900 leading-snug">{booking.movie.title}</h3>
                  <p className="text-xs text-slate-500">
                    {booking.showtime.language} · {booking.showtime.format} · {booking.movie.certification} ·{' '}
                    {formatRuntime(booking.movie.runtimeMinutes)}
                  </p>
                  <p className="text-xs font-medium text-slate-700 pt-1">
                    {booking.theater.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-bold uppercase tracking-wide text-amber-300">
                      {booking.showtime.screenLabel}
                    </span>
                    <span className="font-semibold text-teal-700">
                      {booking.showtime.soundLabel}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {booking.showDate.dayLabel}, {booking.showDate.dateNum} {booking.showDate.monthLabel} ·{' '}
                    {booking.showtime.timeLabel}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-600">
                    Seats ({booking.seats.length})
                  </span>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-slate-900">
                      {booking.seats.map((s) => s.id).join(', ')}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatSeatTierSummary(booking.seats)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Tickets Subtotal</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(pricing.subtotalInr)}
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFeeBreakdown((prev) => !prev)}
                      aria-expanded={showFeeBreakdown}
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Convenience Fee & Commission</span>
                      {showFeeBreakdown ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatInr(pricing.convenienceFeeInr)}
                    </span>
                  </div>

                  {showFeeBreakdown && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>
                          Base handling fee (₹{feePerSeatInr} × {booking.seats.length})
                        </span>
                        <span className="tabular-nums font-medium text-slate-800">
                          {formatInr(pricing.baseFeeInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Integrated GST (18% on fee)</span>
                        <span className="tabular-nums font-medium text-slate-800">
                          {formatInr(pricing.gstOnFeeInr)}
                        </span>
                      </div>
                      {onViewEarnings && (
                        <div className="border-t border-dashed border-slate-200 pt-1.5 space-y-1 text-[11px] text-slate-500">
                          <div className="flex items-center justify-between">
                            <span>Owner commission ({commissionRatePct}%)</span>
                            <span className="tabular-nums font-semibold text-slate-700">
                              {formatInr(pricing.partnerCommissionInr)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-emerald-700 font-semibold">
                            <span>Your profit (comm. + fee)</span>
                            <span className="tabular-nums">
                              {formatInr(
                                Math.round(
                                  (pricing.partnerCommissionInr + pricing.baseFeeInr) /
                                    Math.max(1, booking.seats.length),
                                ),
                              )}
                              /ticket · {formatInr(pricing.partnerCommissionInr + pricing.baseFeeInr)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Estimated theatre share</span>
                            <span className="tabular-nums font-medium text-slate-700">
                              {formatInr(pricing.theatreNetPayoutInr)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <p className="text-[10px] leading-snug text-slate-500">
                              Owner-only commission preview.
                            </p>
                            <button
                              type="button"
                              onClick={onViewEarnings}
                              className="shrink-0 text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                            >
                              Owner Portal →
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {checkoutTotals.snackTotalInr > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">Snacks & Combos</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatInr(checkoutTotals.snackTotalInr)}
                    </span>
                  </div>
                )}
                {checkoutTotals.discountInr > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700">
                    <span>Offer ({checkoutTotals.promoCode})</span>
                    <span className="font-semibold tabular-nums">
                      −{formatInr(checkoutTotals.discountInr)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
                  <span className="text-base font-bold text-slate-900">Amount Payable</span>
                  <span className="text-lg font-extrabold text-rose-600 tabular-nums">
                    {formatInr(totalAmountInr)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                <p className="text-sm font-semibold text-slate-900">Express Counter Settlement</p>
                <p className="text-xs text-slate-600">
                  Paying directly at the Movie Pay booking counter for 2 standard tickets.
                </p>
              </div>
              <div className="space-y-1.5 text-sm">
                {checkoutTotals.snackTotalInr > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">Snacks & Combos</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatInr(checkoutTotals.snackTotalInr)}
                    </span>
                  </div>
                )}
                {checkoutTotals.discountInr > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700">
                    <span>Offer ({checkoutTotals.promoCode})</span>
                    <span className="font-semibold tabular-nums">
                      −{formatInr(checkoutTotals.discountInr)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-base font-bold text-slate-900">Amount Payable</span>
                  <span className="text-lg font-extrabold text-rose-600 tabular-nums">
                    {formatInr(totalAmountInr)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onBrowseMovies}
                className="w-full rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Or pick a movie, theater & seats
              </button>
            </div>
          )}

          {/* Promo Offers */}
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Tag className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              <span>Apply Promo Offer</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="MYSA100"
                aria-label="Promo code"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 uppercase focus:border-slate-900 focus:outline-none"
              />
              {appliedPromoCode ? (
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleApplyPromo()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROMO_OFFERS.map((offer) => (
                <button
                  key={offer.code}
                  type="button"
                  onClick={() => handleApplyPromo(offer.code)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                    appliedPromoCode === offer.code
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-dashed border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-500'
                  }`}
                >
                  {offer.code} ({offer.label})
                </button>
              ))}
            </div>
            {promoMessage && (
              <p
                className={`text-[11px] font-medium ${
                  appliedPromoCode ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {promoMessage}
              </p>
            )}
          </div>

          {/* Snacks & Combos */}
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Popcorn className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>Grab a Bite (Optional)</span>
            </div>
            <div className="space-y-2">
              {CINEMA_SNACKS.map((snack) => {
                const qty = snackQuantities[snack.id] ?? 0;
                return (
                  <div
                    key={snack.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{snack.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {snack.detail} · <strong className="text-slate-700">{formatInr(snack.priceInr)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateSnackQty(snack.id, -1)}
                            aria-label={`Remove ${snack.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="w-4 text-center font-mono text-xs font-bold text-slate-900">
                            {qty}
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => updateSnackQty(snack.id, 1)}
                        aria-label={`Add ${snack.name}`}
                        className="flex h-6 w-6 items-center justify-center rounded border border-rose-600 bg-white text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
