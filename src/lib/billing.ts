import type {
  BillingInterval,
  BrandProfile,
  EffectivePlanState,
  MembershipEntitlements,
  MembershipId,
  PlanStatus,
  PlanTier,
} from './types';

export interface BillingPlan {
  id: PlanTier;
  membershipId: MembershipId;
  membershipName: string;
  interval: BillingInterval;
  intervalLabel: string;
  name: string;
  durationLabel: string;
  durationDays: number;
  priceInr: number;
  amountPaise: number;
  effectiveMonthlyInr: number;
  savingsPct: number;
  recommended?: boolean;
  monthlyQuota: number;
  badge?: string;
  description: string;
  features: readonly string[];
}

export interface MembershipFeatureItem {
  label: string;
  unlocked: boolean;
  requiresTier?: 'Gold' | 'Platinum';
}

export interface MembershipTierGroup {
  id: MembershipId;
  name: string;
  tagline: string;
  badge: string;
  isPopular: boolean;
  baseMonthlyInr: number;
  recommendedInterval: BillingInterval;
  entitlements: MembershipEntitlements;
  features: readonly MembershipFeatureItem[];
  plans: readonly BillingPlan[];
}

export const CHECKOUT_PLAN_IDS = [
  'silver_1m',
  'silver_6m',
  'silver_1y',
  'silver_2y',
  'gold_1m',
  'gold_6m',
  'gold_1y',
  'gold_2y',
  'platinum_1m',
  'platinum_6m',
  'platinum_1y',
  'platinum_2y',
] as const;

export const ALL_PLAN_TIER_IDS = [
  ...CHECKOUT_PLAN_IDS,
  'monthly_1m',
  'half_yearly_6m',
  'annual_1y',
] as const;

export const BILLING_INTERVALS: ReadonlyArray<{
  id: BillingInterval;
  label: string;
  shortLabel: string;
  durationDays: number;
  badgeText?: string;
  isRecommended?: boolean;
}> = [
  { id: '1m', label: '1 Month', shortLabel: '1M', durationDays: 30 },
  { id: '6m', label: '6 Months', shortLabel: '6M', durationDays: 180, badgeText: 'Up to 10% off' },
  {
    id: '1y',
    label: '1 Year',
    shortLabel: '1Y',
    durationDays: 365,
    badgeText: 'Save 20%',
    isRecommended: true,
  },
  { id: '2y', label: '2 Years', shortLabel: '2Y', durationDays: 730, badgeText: 'Save 30%' },
];

export const ENTITLEMENTS_BY_MEMBERSHIP: Record<MembershipId, MembershipEntitlements> = {
  silver: {
    membershipId: 'silver',
    membershipName: 'Silver',
    monthlyQuota: 300,
    maxStores: 1,
    allowedLanguages: ['en'],
    whatsappCareEnabled: false,
    customQrBrandingEnabled: false,
    prioritySupport: false,
  },
  gold: {
    membershipId: 'gold',
    membershipName: 'Gold',
    monthlyQuota: 1000,
    maxStores: 1,
    allowedLanguages: ['en', 'hi', 'hinglish'],
    whatsappCareEnabled: true,
    customQrBrandingEnabled: true,
    prioritySupport: false,
  },
  platinum: {
    membershipId: 'platinum',
    membershipName: 'Platinum',
    monthlyQuota: 3000,
    maxStores: 5,
    allowedLanguages: ['en', 'hi', 'hinglish'],
    whatsappCareEnabled: true,
    customQrBrandingEnabled: true,
    prioritySupport: true,
  },
};

export const BILLING_PLANS: readonly BillingPlan[] = [
  // Silver Membership (₹699/mo base)
  {
    id: 'silver_1m',
    membershipId: 'silver',
    membershipName: 'Silver',
    interval: '1m',
    intervalLabel: '1 Month',
    name: 'Silver · 1 Month',
    durationLabel: '30 days validity',
    durationDays: 30,
    priceInr: 699,
    amountPaise: 69900,
    effectiveMonthlyInr: 699,
    savingsPct: 0,
    monthlyQuota: 300,
    badge: 'Monthly',
    description: 'Essential 1-store QR link and English Google review drafts.',
    features: [
      '1 dedicated store link (/r/<slug>)',
      '300 English AI review drafts / month',
      'Standard BizReviews QR standee & scan counter',
    ],
  },
  {
    id: 'silver_6m',
    membershipId: 'silver',
    membershipName: 'Silver',
    interval: '6m',
    intervalLabel: '6 Months',
    name: 'Silver · 6 Months',
    durationLabel: '180 days validity',
    durationDays: 180,
    priceInr: 3799,
    amountPaise: 379900,
    effectiveMonthlyInr: 633,
    savingsPct: 9,
    monthlyQuota: 300,
    badge: 'Save 9%',
    description: 'Essential 1-store QR link and English Google review drafts.',
    features: [
      '1 dedicated store link (/r/<slug>)',
      '300 English AI review drafts / month',
      'Standard BizReviews QR standee & scan counter',
    ],
  },
  {
    id: 'silver_1y',
    membershipId: 'silver',
    membershipName: 'Silver',
    interval: '1y',
    intervalLabel: '1 Year',
    name: 'Silver · 1 Year',
    durationLabel: '365 days validity',
    durationDays: 365,
    priceInr: 6699,
    amountPaise: 669900,
    effectiveMonthlyInr: 558,
    savingsPct: 20,
    recommended: true,
    monthlyQuota: 300,
    badge: 'Recommended · Save 20%',
    description: 'Essential 1-store QR link and English Google review drafts.',
    features: [
      '1 dedicated store link (/r/<slug>)',
      '300 English AI review drafts / month',
      'Standard BizReviews QR standee & scan counter',
    ],
  },
  {
    id: 'silver_2y',
    membershipId: 'silver',
    membershipName: 'Silver',
    interval: '2y',
    intervalLabel: '2 Years',
    name: 'Silver · 2 Years',
    durationLabel: '730 days validity',
    durationDays: 730,
    priceInr: 11699,
    amountPaise: 1169900,
    effectiveMonthlyInr: 487,
    savingsPct: 30,
    monthlyQuota: 300,
    badge: 'Save 30%',
    description: 'Essential 1-store QR link and English Google review drafts.',
    features: [
      '1 dedicated store link (/r/<slug>)',
      '300 English AI review drafts / month',
      'Standard BizReviews QR standee & scan counter',
    ],
  },

  // Gold Membership (₹999/mo base — Popular)
  {
    id: 'gold_1m',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '1m',
    intervalLabel: '1 Month',
    name: 'Gold · 1 Month',
    durationLabel: '30 days validity',
    durationDays: 30,
    priceInr: 999,
    amountPaise: 99900,
    effectiveMonthlyInr: 999,
    savingsPct: 0,
    monthlyQuota: 1000,
    badge: 'Monthly',
    description: 'Full Google + WhatsApp 1–3★ care, Hindi/Hinglish AI & custom logo QR.',
    features: [
      '1,000 AI drafts / month (EN, Hindi & Hinglish)',
      '1–3★ Private WhatsApp Care + quick issue tags',
      'Custom QR Studio logo crest & brand theme colors',
    ],
  },
  {
    id: 'gold_6m',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '6m',
    intervalLabel: '6 Months',
    name: 'Gold · 6 Months',
    durationLabel: '180 days validity',
    durationDays: 180,
    priceInr: 5399,
    amountPaise: 539900,
    effectiveMonthlyInr: 900,
    savingsPct: 10,
    monthlyQuota: 1000,
    badge: 'Save 10%',
    description: 'Full Google + WhatsApp 1–3★ care, Hindi/Hinglish AI & custom logo QR.',
    features: [
      '1,000 AI drafts / month (EN, Hindi & Hinglish)',
      '1–3★ Private WhatsApp Care + quick issue tags',
      'Custom QR Studio logo crest & brand theme colors',
    ],
  },
  {
    id: 'gold_1y',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '1y',
    intervalLabel: '1 Year',
    name: 'Gold · 1 Year',
    durationLabel: '365 days validity',
    durationDays: 365,
    priceInr: 9599,
    amountPaise: 959900,
    effectiveMonthlyInr: 800,
    savingsPct: 20,
    recommended: true,
    monthlyQuota: 1000,
    badge: 'Recommended · Save 20%',
    description: 'Full Google + WhatsApp 1–3★ care, Hindi/Hinglish AI & custom logo QR.',
    features: [
      '1,000 AI drafts / month (EN, Hindi & Hinglish)',
      '1–3★ Private WhatsApp Care + quick issue tags',
      'Custom QR Studio logo crest & brand theme colors',
    ],
  },
  {
    id: 'gold_2y',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '2y',
    intervalLabel: '2 Years',
    name: 'Gold · 2 Years',
    durationLabel: '730 days validity',
    durationDays: 730,
    priceInr: 16799,
    amountPaise: 1679900,
    effectiveMonthlyInr: 700,
    savingsPct: 30,
    monthlyQuota: 1000,
    badge: 'Save 30%',
    description: 'Full Google + WhatsApp 1–3★ care, Hindi/Hinglish AI & custom logo QR.',
    features: [
      '1,000 AI drafts / month (EN, Hindi & Hinglish)',
      '1–3★ Private WhatsApp Care + quick issue tags',
      'Custom QR Studio logo crest & brand theme colors',
    ],
  },

  // Platinum Membership (₹1,999/mo base — Multi-Store)
  {
    id: 'platinum_1m',
    membershipId: 'platinum',
    membershipName: 'Platinum',
    interval: '1m',
    intervalLabel: '1 Month',
    name: 'Platinum · 1 Month',
    durationLabel: '30 days validity',
    durationDays: 30,
    priceInr: 1999,
    amountPaise: 199900,
    effectiveMonthlyInr: 1999,
    savingsPct: 0,
    monthlyQuota: 3000,
    badge: 'Monthly',
    description: 'Multi-branch growth suite unlocking up to 5 stores and 3,000 AI drafts/mo.',
    features: [
      'Up to 5 stores & QR links under 1 account',
      '3,000 AI drafts / month per store (all languages)',
      'Priority WhatsApp & setup support',
    ],
  },
  {
    id: 'platinum_6m',
    membershipId: 'platinum',
    membershipName: 'Platinum',
    interval: '6m',
    intervalLabel: '6 Months',
    name: 'Platinum · 6 Months',
    durationLabel: '180 days validity',
    durationDays: 180,
    priceInr: 10799,
    amountPaise: 1079900,
    effectiveMonthlyInr: 1800,
    savingsPct: 10,
    monthlyQuota: 3000,
    badge: 'Save 10%',
    description: 'Multi-branch growth suite unlocking up to 5 stores and 3,000 AI drafts/mo.',
    features: [
      'Up to 5 stores & QR links under 1 account',
      '3,000 AI drafts / month per store (all languages)',
      'Priority WhatsApp & setup support',
    ],
  },
  {
    id: 'platinum_1y',
    membershipId: 'platinum',
    membershipName: 'Platinum',
    interval: '1y',
    intervalLabel: '1 Year',
    name: 'Platinum · 1 Year',
    durationLabel: '365 days validity',
    durationDays: 365,
    priceInr: 19199,
    amountPaise: 1919900,
    effectiveMonthlyInr: 1600,
    savingsPct: 20,
    recommended: true,
    monthlyQuota: 3000,
    badge: 'Recommended · Save 20%',
    description: 'Multi-branch growth suite unlocking up to 5 stores and 3,000 AI drafts/mo.',
    features: [
      'Up to 5 stores & QR links under 1 account',
      '3,000 AI drafts / month per store (all languages)',
      'Priority WhatsApp & setup support',
    ],
  },
  {
    id: 'platinum_2y',
    membershipId: 'platinum',
    membershipName: 'Platinum',
    interval: '2y',
    intervalLabel: '2 Years',
    name: 'Platinum · 2 Years',
    durationLabel: '730 days validity',
    durationDays: 730,
    priceInr: 33599,
    amountPaise: 3359900,
    effectiveMonthlyInr: 1400,
    savingsPct: 30,
    monthlyQuota: 3000,
    badge: 'Save 30%',
    description: 'Multi-branch growth suite unlocking up to 5 stores and 3,000 AI drafts/mo.',
    features: [
      'Up to 5 stores & QR links under 1 account',
      '3,000 AI drafts / month per store (all languages)',
      'Priority WhatsApp & setup support',
    ],
  },
] as const;

const LEGACY_BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: 'monthly_1m',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '1m',
    intervalLabel: '1 Month',
    name: '1 Month (Legacy)',
    durationLabel: '30 days validity',
    durationDays: 30,
    priceInr: 699,
    amountPaise: 69900,
    effectiveMonthlyInr: 699,
    savingsPct: 0,
    monthlyQuota: 500,
    description: 'Legacy 1-month plan.',
    features: ['Full Brand Desk & Store QR access'],
  },
  {
    id: 'half_yearly_6m',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '6m',
    intervalLabel: '6 Months',
    name: 'Half Yearly (Legacy)',
    durationLabel: '180 days validity',
    durationDays: 180,
    priceInr: 4999,
    amountPaise: 499900,
    effectiveMonthlyInr: 833,
    savingsPct: 0,
    monthlyQuota: 500,
    description: 'Legacy 6-month plan.',
    features: ['Full Brand Desk & Store QR access'],
  },
  {
    id: 'annual_1y',
    membershipId: 'gold',
    membershipName: 'Gold',
    interval: '1y',
    intervalLabel: '1 Year',
    name: 'Yearly (Legacy)',
    durationLabel: '365 days validity',
    durationDays: 365,
    priceInr: 9999,
    amountPaise: 999900,
    effectiveMonthlyInr: 833,
    savingsPct: 0,
    monthlyQuota: 500,
    description: 'Legacy 1-year plan.',
    features: ['Full Brand Desk & Store QR access'],
  },
];

export const MEMBERSHIP_TIERS: readonly MembershipTierGroup[] = [
  {
    id: 'silver',
    name: 'Silver',
    tagline: 'Starter Google review QR for a single outlet.',
    badge: 'Starter',
    isPopular: false,
    baseMonthlyInr: 699,
    recommendedInterval: '1y',
    entitlements: ENTITLEMENTS_BY_MEMBERSHIP.silver,
    features: [
      { label: '1 store QR link (/r/<slug>)', unlocked: true },
      { label: '300 AI review drafts / month', unlocked: true },
      { label: 'English AI Google review drafts (4–5★)', unlocked: true },
      { label: 'Standard QR standee & live scan analytics', unlocked: true },
      { label: 'Hindi & Hinglish AI drafts', unlocked: false, requiresTier: 'Gold' },
      { label: '1–3★ Private WhatsApp Care routing', unlocked: false, requiresTier: 'Gold' },
      { label: 'Custom QR Studio logo & brand colors', unlocked: false, requiresTier: 'Gold' },
      { label: 'Multi-store outlets (up to 5 stores)', unlocked: false, requiresTier: 'Platinum' },
    ],
    plans: BILLING_PLANS.filter((p) => p.membershipId === 'silver'),
  },
  {
    id: 'gold',
    name: 'Gold',
    tagline: 'Complete reputation engine with WhatsApp Care & branding.',
    badge: 'Most Popular',
    isPopular: true,
    baseMonthlyInr: 999,
    recommendedInterval: '1y',
    entitlements: ENTITLEMENTS_BY_MEMBERSHIP.gold,
    features: [
      { label: '1 store QR link (/r/<slug>)', unlocked: true },
      { label: '1,000 AI review drafts / month', unlocked: true },
      { label: 'English, Hindi & Hinglish AI drafts', unlocked: true },
      { label: '1–3★ Private WhatsApp Care + issue tags', unlocked: true },
      { label: 'Custom QR Studio logo & brand theme colors', unlocked: true },
      { label: 'Real-time scan & review outcome analytics', unlocked: true },
      { label: 'Multi-store outlets (up to 5 stores)', unlocked: false, requiresTier: 'Platinum' },
      { label: 'Priority WhatsApp & setup support', unlocked: false, requiresTier: 'Platinum' },
    ],
    plans: BILLING_PLANS.filter((p) => p.membershipId === 'gold'),
  },
  {
    id: 'platinum',
    name: 'Platinum',
    tagline: 'Built for multi-branch brands needing scale & priority support.',
    badge: 'Multi-Store Pro',
    isPopular: false,
    baseMonthlyInr: 1999,
    recommendedInterval: '1y',
    entitlements: ENTITLEMENTS_BY_MEMBERSHIP.platinum,
    features: [
      { label: 'Up to 5 store QR links under 1 account', unlocked: true },
      { label: '3,000 AI drafts / month per store', unlocked: true },
      { label: 'English, Hindi & Hinglish AI drafts', unlocked: true },
      { label: '1–3★ Private WhatsApp Care + issue tags', unlocked: true },
      { label: 'Custom QR Studio logo & brand theme colors', unlocked: true },
      { label: 'Real-time cross-store analytics & logs', unlocked: true },
      { label: 'Priority WhatsApp & onboarding support', unlocked: true },
    ],
    plans: BILLING_PLANS.filter((p) => p.membershipId === 'platinum'),
  },
];

const PLAN_BY_ID = new Map<PlanTier, BillingPlan>(
  [...BILLING_PLANS, ...LEGACY_BILLING_PLANS].map((p) => [p.id, p])
);

export function getBillingPlan(planId: string | null | undefined): BillingPlan | null {
  if (!planId) return null;
  return PLAN_BY_ID.get(planId as PlanTier) ?? null;
}

export function isCheckoutPlanId(planId: string | null | undefined): planId is BillingPlan['id'] {
  if (!planId) return false;
  return (CHECKOUT_PLAN_IDS as readonly string[]).includes(planId);
}

export function getMembershipEntitlements(
  planTier: PlanTier | null | undefined,
  isSuperAdmin = false,
  planStatus?: PlanStatus | null
): MembershipEntitlements {
  if (isSuperAdmin) {
    return ENTITLEMENTS_BY_MEMBERSHIP.platinum;
  }

  const plan = getBillingPlan(planTier);
  if (plan) {
    return ENTITLEMENTS_BY_MEMBERSHIP[plan.membershipId];
  }

  if (planStatus === 'comped') {
    return ENTITLEMENTS_BY_MEMBERSHIP.gold;
  }

  return ENTITLEMENTS_BY_MEMBERSHIP.silver;
}

export function formatInrFromPaise(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export function computeDaysRemaining(
  expiresAt: string | null | undefined,
  now = new Date()
): number | null {
  if (!expiresAt) return null;
  const expMs = Date.parse(expiresAt);
  if (Number.isNaN(expMs)) return null;
  const diffMs = expMs - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

/**
 * Computes effective billing entitlement for a brand account (always server-side).
 * Expired 'active' or timed 'comped' accounts lose both Admin and Store QR access immediately.
 */
export function getEffectivePlanState(
  profile:
    | Pick<BrandProfile, 'plan_status' | 'plan_tier' | 'plan_expires_at' | 'paid_at'>
    | null
    | undefined,
  isSuperAdmin: boolean,
  now = new Date()
): EffectivePlanState {
  if (isSuperAdmin) {
    return {
      hasAccess: true,
      status: 'superadmin',
      planTier: profile?.plan_tier ?? null,
      expiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isComped: false,
    };
  }

  if (!profile) {
    return {
      hasAccess: false,
      status: 'unpaid',
      planTier: null,
      expiresAt: null,
      daysRemaining: 0,
      isExpired: false,
      isComped: false,
    };
  }

  const rawStatus = profile.plan_status ?? 'unpaid';
  const expiresAt = profile.plan_expires_at ?? null;
  const expMs = expiresAt ? Date.parse(expiresAt) : NaN;
  const hasFutureExpiry = !Number.isNaN(expMs) && expMs > now.getTime();

  if (rawStatus === 'comped') {
    // 'comped' can either be perpetual (plan_expires_at = null) or time-boxed by superadmin.
    if (expiresAt && !hasFutureExpiry) {
      return {
        hasAccess: false,
        status: 'expired',
        planTier: profile.plan_tier ?? null,
        expiresAt,
        daysRemaining: 0,
        isExpired: true,
        isComped: true,
      };
    }
    return {
      hasAccess: true,
      status: 'comped',
      planTier: profile.plan_tier ?? null,
      expiresAt,
      daysRemaining: computeDaysRemaining(expiresAt, now),
      isExpired: false,
      isComped: true,
    };
  }

  if (rawStatus === 'active') {
    if (hasFutureExpiry) {
      return {
        hasAccess: true,
        status: 'active',
        planTier: profile.plan_tier ?? null,
        expiresAt,
        daysRemaining: computeDaysRemaining(expiresAt, now),
        isExpired: false,
        isComped: false,
      };
    }
    return {
      hasAccess: false,
      status: 'expired',
      planTier: profile.plan_tier ?? null,
      expiresAt,
      daysRemaining: 0,
      isExpired: true,
      isComped: false,
    };
  }

  return {
    hasAccess: false,
    status: rawStatus === 'expired' ? 'expired' : rawStatus === 'cancelled' ? 'cancelled' : 'unpaid',
    planTier: profile.plan_tier ?? null,
    expiresAt,
    daysRemaining: 0,
    isExpired: rawStatus === 'expired',
    isComped: false,
  };
}

/**
 * Stacks a new duration on top of an unexpired future expiry so early renewals never lose remaining days.
 */
export function computeNewPlanExpiry(
  currentExpiresAt: string | null | undefined,
  durationDays: number,
  now = new Date()
): { grantedFromIso: string; expiresAtIso: string } {
  const currentMs = currentExpiresAt ? Date.parse(currentExpiresAt) : NaN;
  const baseMs = !Number.isNaN(currentMs) && currentMs > now.getTime() ? currentMs : now.getTime();
  const expiresMs = baseMs + durationDays * 24 * 60 * 60 * 1000;
  return {
    grantedFromIso: new Date(baseMs).toISOString(),
    expiresAtIso: new Date(expiresMs).toISOString(),
  };
}

export interface RazorpayPaymentAttempt {
  id: string;
  status?: string;
  amount?: number;
  currency?: string;
  order_id?: string;
  error_description?: string | null;
  error_reason?: string | null;
  created_at?: number;
}

/**
 * Picks the best fulfillable payment attempt for a Razorpay order (prefers captured over authorized, newest first).
 */
export function selectFulfillableRazorpayPayment(
  items: RazorpayPaymentAttempt[]
): RazorpayPaymentAttempt | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const sorted = [...items].sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0));
  const captured = sorted.find((item) => item?.id && item.status === 'captured');
  if (captured) return captured;
  const authorized = sorted.find((item) => item?.id && item.status === 'authorized');
  return authorized ?? null;
}

/**
 * Extracts a concise failure reason only when all payment attempts on an order have already reached 'failed'.
 */
export function findLatestFailureReason(items: RazorpayPaymentAttempt[]): string | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const hasNonFailed = items.some((item) => item?.status !== 'failed');
  if (hasNonFailed) return null;
  const sorted = [...items].sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0));
  const latest = sorted[0];
  return latest?.error_description || latest?.error_reason || 'Payment failed';
}
