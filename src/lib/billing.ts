import type { BrandProfile, EffectivePlanState, PlanTier } from './types';

export interface BillingPlan {
  id: PlanTier;
  name: string;
  durationLabel: string;
  durationDays: number;
  priceInr: number;
  amountPaise: number;
  monthlyQuota: number;
  badge?: string;
  description: string;
  features: readonly string[];
}

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: 'monthly_1m',
    name: '1 Month',
    durationLabel: '30 days validity',
    durationDays: 30,
    priceInr: 699,
    amountPaise: 69900,
    monthlyQuota: 500,
    badge: 'Monthly',
    description: 'Ideal for getting started with your counter QR and review routing.',
    features: [
      '1 dedicated store link (/r/<slug>) & QR Studio',
      'AI review drafts in English, Hindi & Hinglish',
      '4–5★ Google copies & 1–3★ private WhatsApp care',
      '500 AI drafts / month quota',
    ],
  },
  {
    id: 'half_yearly_6m',
    name: 'Half Yearly',
    durationLabel: '180 days validity',
    durationDays: 180,
    priceInr: 4999,
    amountPaise: 499900,
    monthlyQuota: 500,
    badge: '6 Months',
    description: 'Continuous half-year coverage with uninterrupted QR and admin access.',
    features: [
      'Everything in the 1 Month plan',
      '6 months uninterrupted QR link & Brand Desk access',
      'Real-time scan, draft & conversion analytics',
      '500 AI drafts / month quota',
    ],
  },
  {
    id: 'annual_1y',
    name: 'Yearly',
    durationLabel: '365 days validity',
    durationDays: 365,
    priceInr: 9999,
    amountPaise: 999900,
    monthlyQuota: 500,
    badge: '1 Year',
    description: 'Full-year coverage keeping your Brand Desk and Store QR unlocked for 365 days.',
    features: [
      'Everything in the Half Yearly plan',
      'Full 365 days uninterrupted Brand & QR access',
      'Print-ready counter standee & live WhatsApp care',
      '500 AI drafts / month quota',
    ],
  },
] as const;

const PLAN_BY_ID = new Map<PlanTier, BillingPlan>(BILLING_PLANS.map((p) => [p.id, p]));

export function getBillingPlan(planId: string | null | undefined): BillingPlan | null {
  if (!planId) return null;
  return PLAN_BY_ID.get(planId as PlanTier) ?? null;
}

export function formatInrFromPaise(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export function computeDaysRemaining(expiresAt: string | null | undefined, now = new Date()): number | null {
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
  profile: Pick<BrandProfile, 'plan_status' | 'plan_tier' | 'plan_expires_at' | 'paid_at'> | null | undefined,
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
    if (!hasFutureExpiry) {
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
    status: rawStatus === 'expired' || rawStatus === 'cancelled' ? rawStatus : 'unpaid',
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
 * Extracts a concise failure reason only when all payment attempts on an order have reached 'failed'.
 */
export function findLatestFailureReason(items: RazorpayPaymentAttempt[]): string | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const hasNonFailed = items.some((item) => item?.status !== 'failed');
  if (hasNonFailed) return null;
  const sorted = [...items].sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0));
  const latest = sorted[0];
  return latest?.error_description || latest?.error_reason || 'Payment failed';
}
