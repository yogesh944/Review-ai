'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import {
  ArrowRight,
  Check,
  CreditCard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { BILLING_PLANS, formatInrFromPaise, getBillingPlan } from '@/lib/billing';
import { formatDateShort, formatDateTime } from '@/lib/super-admin-ui';
import type {
  BrandProfile,
  EffectivePlanState,
  PaymentRecord,
  PlanTier,
} from '@/lib/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      close?: () => void;
      on: (event: string, cb: (res: unknown) => void) => void;
    };
  }
}

export default function BillingCheckoutClient({
  profile,
  planState: initialPlanState,
  payments: initialPayments,
  razorpayConfigured,
  isSuperAdmin,
}: {
  profile: BrandProfile;
  planState: EffectivePlanState;
  payments: PaymentRecord[];
  razorpayConfigured: boolean;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [loadingPlanId, setLoadingPlanId] = useState<PlanTier | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [planState, setPlanState] = useState<EffectivePlanState>(initialPlanState);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activePlanMeta = getBillingPlan(planState.planTier);
  const hasPendingOrders = payments.some((p) => p.status === 'created');
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollInFlightRef = useRef(false);
  const activeOrderIdRef = useRef<string | null>(null);
  const activeRazorpayRef = useRef<{ close?: () => void } | null>(null);

  function stopOrderPolling() {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollInFlightRef.current = false;
    activeOrderIdRef.current = null;
  }

  useEffect(() => {
    return () => stopOrderPolling();
  }, []);

  async function syncOrdersOnce(opts: { silent?: boolean; trackOrderId?: string } = {}) {
    if (pollInFlightRef.current) return false;
    pollInFlightRef.current = true;
    try {
      const res = await fetch('/api/billing/sync', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        planState?: EffectivePlanState;
        payments?: PaymentRecord[];
        redirectTo?: string | null;
      };

      if (!res.ok) {
        if (!opts.silent) {
          setError(data.error || 'Could not sync pending Razorpay payment.');
        }
        return false;
      }

      if (data.payments) {
        setPayments(data.payments);
      }
      if (data.planState) {
        setPlanState(data.planState);
      }

      if (data.redirectTo) {
        stopOrderPolling();
        try {
          activeRazorpayRef.current?.close?.();
        } catch {
          // ignore if modal already closed
        }
        activeRazorpayRef.current = null;
        setLoadingPlanId(null);
        setSuccessMsg('Payment confirmed via Razorpay! Unlocking your Brand Desk...');
        router.push(data.redirectTo);
        router.refresh();
        return true;
      }

      if (opts.trackOrderId && data.payments) {
        const tracked = data.payments.find((p) => p.razorpay_order_id === opts.trackOrderId);
        if (tracked?.status === 'failed') {
          stopOrderPolling();
          try {
            activeRazorpayRef.current?.close?.();
          } catch {
            // ignore if modal already closed
          }
          activeRazorpayRef.current = null;
          setLoadingPlanId(null);
          setError(tracked.error_reason || 'Payment failed in Razorpay. Please try again.');
          return true;
        }
      }

      if (!opts.silent) {
        if (data.payments?.some((p) => p.status === 'created')) {
          setSuccessMsg(
            'Razorpay has not confirmed completion yet. If money was debited via UPI/netbanking, wait 30 seconds and click sync again.'
          );
        } else {
          setSuccessMsg('Order statuses refreshed from Razorpay. Select any plan above to pay.');
        }
      }
      return false;
    } catch {
      if (!opts.silent) {
        setError('Network error while checking Razorpay order status.');
      }
      return false;
    } finally {
      pollInFlightRef.current = false;
    }
  }

  function startOrderPolling(orderId: string) {
    stopOrderPolling();
    activeOrderIdRef.current = orderId;
    let ticks = 0;
    pollTimerRef.current = setInterval(() => {
      ticks += 1;
      if (ticks > 42 || activeOrderIdRef.current !== orderId) {
        stopOrderPolling();
        return;
      }
      void syncOrdersOnce({ silent: true, trackOrderId: orderId });
    }, 6000);
  }

  async function handleSyncPending() {
    if (isSyncing || !razorpayConfigured) return;
    setError(null);
    setSuccessMsg(null);
    setIsSyncing(true);

    try {
      await syncOrdersOnce({ silent: false });
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleCheckout(planId: PlanTier) {
    setError(null);
    setSuccessMsg(null);

    if (!razorpayConfigured) {
      setError(
        'Razorpay payment gateway keys are not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      );
      return;
    }

    if (!scriptLoaded && !window.Razorpay) {
      setError('Razorpay Checkout script is still loading. Please wait a second and try again.');
      return;
    }

    setLoadingPlanId(planId);

    try {
      const orderRes = await fetch('/api/billing/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });

      const orderData = (await orderRes.json().catch(() => ({}))) as {
        error?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        plan?: { name: string; durationDays: number; priceInr: number };
        prefill?: { name?: string; email?: string };
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
        setError(orderData.error || 'Could not initiate payment order.');
        setLoadingPlanId(null);
        return;
      }

      const RazorpayCtor = window.Razorpay;
      if (!RazorpayCtor) {
        setError('Unable to initialize Razorpay Checkout window. Please refresh and try again.');
        setLoadingPlanId(null);
        return;
      }

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'BizReviews',
        description: `${orderData.plan?.name ?? 'Brand Plan'} (${orderData.plan?.durationDays ?? ''} days)`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.prefill?.name || '',
          email: orderData.prefill?.email || profile.email,
        },
        notes: {
          plan_id: planId,
          brand_email: profile.email,
        },
        theme: {
          color: '#1C1B18',
        },
        modal: {
          ondismiss: () => {
            stopOrderPolling();
            activeRazorpayRef.current = null;
            setLoadingPlanId(null);
            if (orderData.orderId) {
              void syncOrdersOnce({ silent: true, trackOrderId: orderData.orderId });
            }
          },
        },
        handler: async (response: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          stopOrderPolling();
          activeRazorpayRef.current = null;
          try {
            const verifyRes = await fetch('/api/billing/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
              redirectTo?: string;
            };

            if (!verifyRes.ok || !verifyData.ok) {
              setError(
                verifyData.error ||
                  'Payment captured but signature verification failed. Please contact support if debited.'
              );
              setLoadingPlanId(null);
              return;
            }

            setSuccessMsg(
              'Payment verified! Unlocking your Brand Dashboard and Store QR workspace...'
            );
            router.push(verifyData.redirectTo || '/admin');
            router.refresh();
          } catch {
            setError('Network error while confirming payment. Refresh in a moment to check status.');
            setLoadingPlanId(null);
          }
        },
      });

      rzp.on('payment.failed', (failurePayload: unknown) => {
        stopOrderPolling();
        activeRazorpayRef.current = null;
        const desc =
          typeof failurePayload === 'object' &&
          failurePayload !== null &&
          'error' in failurePayload &&
          typeof (failurePayload as { error?: { description?: unknown } }).error?.description ===
            'string'
            ? (failurePayload as { error: { description: string } }).error.description
            : 'Payment was declined or cancelled.';
        setError(desc);
        setLoadingPlanId(null);
        if (orderData.orderId) {
          void syncOrdersOnce({ silent: true, trackOrderId: orderData.orderId });
        }
      });

      activeRazorpayRef.current = rzp;
      rzp.open();
      startOrderPolling(orderData.orderId);
    } catch {
      setError('Network error while connecting to Razorpay.');
      setLoadingPlanId(null);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />

      {/* Top Header */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <nav className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>

          <div className="hidden md:flex items-center gap-2">
            <span className="text-xs font-mono text-[#6B675E] mr-1">
              {profile.email}
            </span>
            {isSuperAdmin && (
              <Link
                href="/super-admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EDD600] bg-[#F5DE4B] hover:bg-[#EDD600] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin
              </Link>
            )}
            {planState.hasAccess && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                Brand Dashboard
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3.5 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DAD6C9] bg-white text-[#1C1B18] hover:bg-[#F3F1E8] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {mobileMenuOpen && (
          <div className="border-t border-[#E7E4DA] bg-[#FBFAF6] px-4 py-4 shadow-lg md:hidden space-y-2">
            <div className="px-1 text-xs font-mono text-[#6B675E] truncate">{profile.email}</div>
            {isSuperAdmin && (
              <Link
                href="/super-admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#EDD600] bg-[#F5DE4B] px-4 py-2.5 text-sm font-semibold text-[#1C1B18]"
              >
                <ShieldCheck className="w-4 h-4" />
                Super Admin
              </Link>
            )}
            {planState.hasAccess && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1C1B18] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Brand Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void handleLogout();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1B18]"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-10 sm:py-14 space-y-10">
        {/* Status Banner */}
        <section className="space-y-4">
          {planState.hasAccess ? (
            <div className="rounded-2xl border border-[#1E8E4E]/30 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-[#1E8E4E]/10 px-3 py-1 text-xs font-semibold text-[#1E8E4E]">
                  <Check className="w-3.5 h-3.5" />
                  Plan Active {activePlanMeta ? `· ${activePlanMeta.name}` : ''}
                </div>
                <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#1C1B18]">
                  Your Brand Desk &amp; Store QR are active
                </h1>
                <p className="mt-1 text-sm text-[#6B675E]">
                  {planState.expiresAt
                    ? `Valid until ${formatDateShort(planState.expiresAt)} (${planState.daysRemaining ?? 0} days remaining). Renewing early adds full plan days on top of your current expiry.`
                    : 'Your workspace has unlimited access granted.'}
                </p>
              </div>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                Open Brand Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : planState.isExpired ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex flex-wrap items-start gap-4">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <Lock className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                  Subscription Expired
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1B18]">
                  Plan expired — Brand Admin &amp; Store QR are locked
                </h1>
                <p className="mt-1 text-sm text-red-900/80">
                  {planState.expiresAt
                    ? `Your previous pass ended on ${formatDateShort(planState.expiresAt)}. `
                    : ''}
                  Renew any plan below via Razorpay to restore your Brand Dashboard and customer QR review page immediately. Your existing store data is safe.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#EDD600] bg-[#FBF4C4] p-6 sm:p-7 flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EDD600] bg-white px-3 py-1 text-xs font-semibold text-[#1C1B18]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Step 2 of 2 · Activate Brand Access
                </span>
                <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1B18]">
                  Choose a plan to unlock your Brand Dashboard &amp; QR Studio
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#1C1B18]/80">
                  Once payment is verified through Razorpay, <strong>{profile.brand_name || 'your brand'}</strong> gets instant access to create its counter QR link, download branded standees, and generate Google &amp; WhatsApp review flows.
                </p>
              </div>
            </div>
          )}

          {!razorpayConfigured && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Razorpay API keys (<code className="font-mono text-xs">RAZORPAY_KEY_ID</code> and{' '}
              <code className="font-mono text-xs">RAZORPAY_KEY_SECRET</code>) are not configured on the server yet. Add them to <code className="font-mono text-xs">.env.local</code> and Vercel environment variables to accept live or test-mode payments.
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-[#1E8E4E]/30 bg-[#1E8E4E]/10 px-4 py-3 text-sm font-semibold text-[#1E8E4E]">
              {successMsg}
            </div>
          )}
        </section>

        {/* 3 Plans Grid */}
        <section className="grid gap-6 md:grid-cols-3">
          {BILLING_PLANS.map((plan) => {
            const isHighlighted = plan.id === 'annual_1y';
            const isBuying = loadingPlanId === plan.id;

            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                  isHighlighted
                    ? 'border-[#EDD600] bg-white shadow-[0_18px_40px_-24px_rgba(28,27,24,0.2)] ring-2 ring-[#F5DE4B]'
                    : 'border-[#E7E4DA] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-[#1C1B18]">{plan.name}</h2>
                    {plan.badge && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isHighlighted
                            ? 'bg-[#F5DE4B] text-[#1C1B18]'
                            : 'bg-[#F4F2EA] text-[#6B675E]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight text-[#1C1B18]">
                      ₹{plan.priceInr.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs font-mono text-[#6B675E]">
                      / {plan.durationLabel}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-[#6B675E] leading-relaxed">{plan.description}</p>

                  <ul className="mt-6 space-y-2.5 text-sm text-[#1C1B18]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#1E8E4E] shrink-0 mt-0.5" strokeWidth={2.5} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-4 border-t border-[#E7E4DA]">
                  <button
                    type="button"
                    disabled={loadingPlanId !== null || isSyncing || !razorpayConfigured}
                    onClick={() => void handleCheckout(plan.id)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50 ${
                      isHighlighted
                        ? 'bg-[#1C1B18] hover:bg-[#35332D] text-white'
                        : 'bg-[#F5DE4B] hover:bg-[#EDD600] text-[#1C1B18]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {isBuying
                        ? 'Opening Razorpay...'
                        : planState.hasAccess
                          ? `Extend +${plan.durationDays}d · ₹${plan.priceInr.toLocaleString('en-IN')}`
                          : `Pay ₹${plan.priceInr.toLocaleString('en-IN')} with Razorpay`}
                    </span>
                  </button>
                  <p className="mt-2 text-center text-[11px] text-[#6B675E]">
                    UPI · Cards · Netbanking · Instant activation
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Payment Receipts */}
        <section className="rounded-2xl border border-[#E7E4DA] bg-white overflow-hidden">
          <div className="border-b border-[#E7E4DA] bg-[#F4F2EA] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#1C1B18]">Your Billing &amp; Payment History</h2>
              {hasPendingOrders && razorpayConfigured && (
                <p className="mt-0.5 text-xs text-[#6B675E]">
                  Completed a payment in UPI or netbanking? Sync directly with Razorpay.
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {hasPendingOrders && razorpayConfigured && (
                <button
                  type="button"
                  disabled={isSyncing || loadingPlanId !== null}
                  onClick={() => void handleSyncPending()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C1B18]/20 bg-white hover:bg-[#F5DE4B] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Checking Razorpay...' : 'Sync payment status'}</span>
                </button>
              )}
              <span className="text-xs font-mono text-[#6B675E]">
                {payments.length} {payments.length === 1 ? 'record' : 'records'}
              </span>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="px-6 py-8 text-sm text-[#6B675E]">
              No Razorpay transactions yet. Select any plan above to activate your Brand Desk.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E4DA] text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
                    <th className="py-3 px-6">Plan</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Order / Payment ID</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E4DA] text-xs sm:text-sm">
                  {payments.map((pay) => {
                    const meta = getBillingPlan(pay.plan_tier);
                    return (
                      <tr key={pay.id} className="hover:bg-[#FBFAF6]">
                        <td className="py-3.5 px-6 font-semibold text-[#1C1B18]">
                          {meta?.name ?? pay.plan_tier} ({pay.duration_days}d)
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#1C1B18]">
                          {formatInrFromPaise(pay.amount_paise)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#6B675E]">
                          <div>{pay.razorpay_order_id}</div>
                          {pay.razorpay_payment_id && (
                            <div className="text-[11px] text-[#1C1B18]">
                              {pay.razorpay_payment_id}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#6B675E]">
                          {pay.granted_until
                            ? `Until ${formatDateShort(pay.granted_until)}`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              pay.status === 'captured'
                                ? 'bg-[#1E8E4E]/10 border-[#1E8E4E]/30 text-[#1E8E4E]'
                                : pay.status === 'failed' || pay.status === 'refunded'
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-[#F4F2EA] border-[#E7E4DA] text-[#6B675E]'
                            }`}
                          >
                            {pay.status}
                          </span>
                          {pay.error_reason && (pay.status === 'failed' || pay.status === 'refunded') && (
                            <p
                              className="mt-1 text-[11px] text-red-600 max-w-[220px] truncate"
                              title={pay.error_reason}
                            >
                              {pay.error_reason}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono text-xs text-[#6B675E]">
                          {formatDateTime(pay.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
