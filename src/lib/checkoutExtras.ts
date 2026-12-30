export interface PromoOffer {
  code: string;
  label: string;
  description: string;
  minSubtotalInr: number;
  discountType: 'flat' | 'percent';
  value: number;
  maxDiscountInr: number;
}

export interface CinemaSnack {
  id: string;
  name: string;
  detail: string;
  priceInr: number;
}

export const PROMO_OFFERS: PromoOffer[] = [
  {
    code: 'MYSA100',
    label: '₹100 OFF',
    description: 'Flat ₹100 off on bookings ₹400 or more',
    minSubtotalInr: 400,
    discountType: 'flat',
    value: 100,
    maxDiscountInr: 100,
  },
  {
    code: 'MOVIE50',
    label: '₹50 OFF',
    description: 'Instant ₹50 off on ticket orders ₹250+',
    minSubtotalInr: 250,
    discountType: 'flat',
    value: 50,
    maxDiscountInr: 50,
  },
  {
    code: 'FIRST20',
    label: '20% OFF',
    description: '20% off up to ₹150 on your booking',
    minSubtotalInr: 200,
    discountType: 'percent',
    value: 20,
    maxDiscountInr: 150,
  },
];

export const CINEMA_SNACKS: CinemaSnack[] = [
  {
    id: 'salted-popcorn',
    name: 'Salted Popcorn (L)',
    detail: 'Fresh buttered theater tub',
    priceInr: 180,
  },
  {
    id: 'caramel-combo',
    name: 'Caramel Popcorn + Coke',
    detail: 'Large tub + chilled 500ml drink',
    priceInr: 290,
  },
  {
    id: 'nachos-salsa',
    name: 'Cheese Nachos & Salsa',
    detail: 'Warm tortilla chips with dips',
    priceInr: 160,
  },
  {
    id: 'cold-coffee',
    name: 'Iced Cold Coffee',
    detail: 'Rich chilled espresso shake',
    priceInr: 140,
  },
];

export function evaluatePromoCode(
  rawCode: string,
  baseAmountInr: number,
): { offer: PromoOffer | null; discountInr: number; error: string | null } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { offer: null, discountInr: 0, error: 'Enter a promo code to apply.' };
  }
  const offer = PROMO_OFFERS.find((o) => o.code === code);
  if (!offer) {
    return {
      offer: null,
      discountInr: 0,
      error: `Invalid code "${code}". Try MYSA100, MOVIE50, or FIRST20.`,
    };
  }
  if (baseAmountInr < offer.minSubtotalInr) {
    return {
      offer: null,
      discountInr: 0,
      error: `${offer.code} requires a minimum booking of ₹${offer.minSubtotalInr}.`,
    };
  }
  const rawDiscount =
    offer.discountType === 'flat'
      ? offer.value
      : Math.round((baseAmountInr * offer.value) / 100);
  const discountInr = Math.min(rawDiscount, offer.maxDiscountInr, Math.max(0, baseAmountInr - 1));
  return { offer, discountInr, error: null };
}

export function calculateSnacksTotal(snackQuantities: Record<string, number>): {
  snackTotalInr: number;
  snackSummary: string;
} {
  let snackTotalInr = 0;
  const parts: string[] = [];
  for (const snack of CINEMA_SNACKS) {
    const qty = Math.max(0, Math.floor(snackQuantities[snack.id] ?? 0));
    if (qty > 0) {
      snackTotalInr += qty * snack.priceInr;
      parts.push(`${qty}× ${snack.name}`);
    }
  }
  return {
    snackTotalInr,
    snackSummary: parts.join(', '),
  };
}

export function calculateCheckoutTotals(params: {
  ticketSubtotalInr: number;
  convenienceFeeInr: number;
  snackQuantities: Record<string, number>;
  appliedPromoCode: string | null;
}) {
  const { snackTotalInr, snackSummary } = calculateSnacksTotal(params.snackQuantities);
  const grossInr = params.ticketSubtotalInr + params.convenienceFeeInr + snackTotalInr;
  const promoResult = params.appliedPromoCode
    ? evaluatePromoCode(params.appliedPromoCode, params.ticketSubtotalInr + snackTotalInr)
    : { offer: null, discountInr: 0, error: null };
  const discountInr = promoResult.discountInr;
  const totalInr = Math.max(1, grossInr - discountInr);

  return {
    snackTotalInr,
    snackSummary,
    promoCode: promoResult.offer?.code ?? null,
    discountInr,
    totalInr,
  };
}
