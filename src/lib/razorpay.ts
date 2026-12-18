import {
  computeNewPlanExpiry,
  findLatestFailureReason,
  getBillingPlan,
  getMembershipEntitlements,
  selectFulfillableRazorpayPayment,
  type RazorpayPaymentAttempt,
} from './billing';
import { verifyRazorpayCheckoutSignature } from './razorpay-crypto';
import { getSupabaseAdmin } from './supabase';
import type { BrandProfile, PaymentRecord } from './types';

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export function getRazorpayConfig(): RazorpayConfig | null {
  const keyId = cleanEnvValue(process.env.RAZORPAY_KEY_ID);
  const keySecret = cleanEnvValue(process.env.RAZORPAY_KEY_SECRET);
  const webhookSecret = cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET);

  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, webhookSecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayConfig() !== null;
}

export function isRazorpayWebhookConfigured(): boolean {
  const cfg = getRazorpayConfig();
  return Boolean(cfg && cfg.webhookSecret);
}

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
}

interface RazorpayPaymentResponse {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
  error_description?: string | null;
}

function buildBasicAuthHeader(keyId: string, keySecret: string): string {
  const token = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');
  return `Basic ${token}`;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: params.currency,
      receipt: params.receipt,
      notes: params.notes,
      payment_capture: 1,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayOrderResponse;
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPaymentResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: {
      Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay payment lookup failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayPaymentResponse;
}

export async function captureRazorpayPayment(
  paymentId: string,
  amountPaise: number,
  currency = 'INR'
): Promise<RazorpayPaymentResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise, currency }),
      signal: AbortSignal.timeout(12000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay payment capture failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayPaymentResponse;
}

interface RazorpayOrderPaymentsCollection {
  items?: RazorpayPaymentAttempt[];
}

export async function fetchRazorpayOrderPayments(
  orderId: string
): Promise<RazorpayPaymentAttempt[]> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const res = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`,
    {
      method: 'GET',
      headers: {
        Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
      },
      signal: AbortSignal.timeout(12000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Razorpay order payments lookup failed (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const payload = (await res.json()) as RazorpayOrderPaymentsCollection;
  return Array.isArray(payload.items) ? payload.items : [];
}

export async function fulfillRazorpayPayment(params: {
  orderId: string;
  paymentId: string;
  signature?: string;
  via: 'checkout_verify' | 'webhook' | 'order_sync';
  expectedUserId?: string;
}): Promise<{
  ok: true;
  alreadyFulfilled: boolean;
  payment: PaymentRecord;
  expiresAt: string | null;
}> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error('Razorpay is not configured.');
  }

  const supabase = getSupabaseAdmin();

  const { data: orderRow, error: orderErr } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_order_id', params.orderId)
    .maybeSingle();

  if (orderErr) {
    throw new Error(`Failed to look up payment order: ${orderErr.message}`);
  }
  if (!orderRow) {
    throw new Error('Payment order not found.');
  }

  const existingPayment = orderRow as PaymentRecord;
  if (params.expectedUserId && existingPayment.user_id !== params.expectedUserId) {
    throw new Error('Order does not belong to the signed-in account.');
  }

  if (existingPayment.status === 'captured') {
    const { data: prof } = await supabase
      .from('profiles')
      .select('plan_expires_at')
      .eq('id', existingPayment.user_id)
      .maybeSingle();
    return {
      ok: true,
      alreadyFulfilled: true,
      payment: existingPayment,
      expiresAt: (prof?.plan_expires_at as string | null | undefined) ?? existingPayment.granted_until,
    };
  }

  if (params.via === 'checkout_verify') {
    const sigValid = verifyRazorpayCheckoutSignature({
      orderId: params.orderId,
      paymentId: params.paymentId,
      signature: params.signature ?? '',
      keySecret: cfg.keySecret,
    });
    if (!sigValid) {
      throw new Error('Invalid Razorpay payment signature.');
    }
  }

  let remotePayment = await fetchRazorpayPayment(params.paymentId);
  if (remotePayment.order_id && remotePayment.order_id !== params.orderId) {
    throw new Error('Razorpay payment does not match order ID.');
  }
  if (
    Number(remotePayment.amount) !== existingPayment.amount_paise ||
    remotePayment.currency.toUpperCase() !== existingPayment.currency.toUpperCase()
  ) {
    throw new Error('Razorpay payment amount or currency mismatch.');
  }

  if (remotePayment.status === 'authorized') {
    remotePayment = await captureRazorpayPayment(
      params.paymentId,
      existingPayment.amount_paise,
      existingPayment.currency
    );
  }

  if (remotePayment.status !== 'captured' && !remotePayment.captured) {
    throw new Error(`Payment has not been captured yet (status: ${remotePayment.status}).`);
  }

  const nowIso = new Date().toISOString();

  // Atomically transition from non-captured -> captured so concurrent verify, order sync & webhook calls never double-extend days.
  const { data: claimedRow, error: claimErr } = await supabase
    .from('payments')
    .update({
      razorpay_payment_id: params.paymentId,
      status: 'captured',
      signature_verified: params.via !== 'order_sync',
      verified_via: params.via,
      error_reason: null,
      updated_at: nowIso,
    })
    .eq('id', existingPayment.id)
    .neq('status', 'captured')
    .select('*')
    .maybeSingle();

  if (claimErr) {
    throw new Error(`Failed to finalize payment row: ${claimErr.message}`);
  }

  if (!claimedRow) {
    const { data: settled } = await supabase
      .from('payments')
      .select('*')
      .eq('id', existingPayment.id)
      .single();
    return {
      ok: true,
      alreadyFulfilled: true,
      payment: (settled ?? existingPayment) as PaymentRecord,
      expiresAt: (settled?.granted_until as string | null | undefined) ?? null,
    };
  }

  const { data: profileData, error: profileErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', existingPayment.user_id)
    .single();

  if (profileErr || !profileData) {
    throw new Error('Failed to load brand account while granting plan access.');
  }

  const profile = profileData as BrandProfile;
  const plan = getBillingPlan(existingPayment.plan_tier);
  const durationDays = plan?.durationDays ?? existingPayment.duration_days;
  const { grantedFromIso, expiresAtIso } = computeNewPlanExpiry(
    profile.plan_expires_at,
    durationDays
  );

  const { error: updateProfileErr } = await supabase
    .from('profiles')
    .update({
      plan_status: 'active',
      plan_tier: existingPayment.plan_tier,
      plan_expires_at: expiresAtIso,
      paid_at: nowIso,
      last_seen_at: nowIso,
    })
    .eq('id', profile.id);

  if (updateProfileErr) {
    throw new Error(`Failed to activate plan entitlement: ${updateProfileErr.message}`);
  }

  const entitlements = getMembershipEntitlements(existingPayment.plan_tier, false, 'active');
  await supabase
    .from('stores')
    .update({ monthly_quota: entitlements.monthlyQuota })
    .eq('owner_id', profile.id);

  const { data: finalPayment } = await supabase
    .from('payments')
    .update({
      granted_from: grantedFromIso,
      granted_until: expiresAtIso,
      updated_at: new Date().toISOString(),
    })
    .eq('id', existingPayment.id)
    .select('*')
    .maybeSingle();

  return {
    ok: true,
    alreadyFulfilled: false,
    payment: (finalPayment ?? claimedRow) as PaymentRecord,
    expiresAt: expiresAtIso,
  };
}

export async function markRazorpayPaymentFailed(params: {
  orderId: string;
  paymentId?: string | null;
  reason?: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase
    .from('payments')
    .update({
      razorpay_payment_id: params.paymentId ?? null,
      status: 'failed',
      error_reason: params.reason ? params.reason.slice(0, 300) : 'Payment failed',
      updated_at: new Date().toISOString(),
    })
    .eq('razorpay_order_id', params.orderId)
    .eq('status', 'created');
}

export async function handleRazorpayRefund(paymentId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_payment_id', paymentId)
    .maybeSingle();

  if (!payment) return;

  const nowIso = new Date().toISOString();
  await supabase
    .from('payments')
    .update({
      status: 'refunded',
      updated_at: nowIso,
    })
    .eq('id', payment.id);

  await supabase
    .from('profiles')
    .update({
      plan_status: 'cancelled',
      plan_expires_at: nowIso,
    })
    .eq('id', payment.user_id)
    .eq('plan_tier', payment.plan_tier);
}

export async function listPaymentsForUser(userId: string, limit = 15): Promise<PaymentRecord[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load payments: ${error.message}`);
  }
  return (data ?? []) as PaymentRecord[];
}

/**
 * Checks recent 'created' Razorpay orders for a user directly against Razorpay's Orders API
 * so completed payments unlock even without webhooks or if checkout verify was interrupted.
 */
export async function reconcilePendingPaymentsForUser(userId: string): Promise<{
  unlockedCount: number;
  checkedCount: number;
}> {
  if (!isRazorpayConfigured()) {
    return { unlockedCount: 0, checkedCount: 0 };
  }

  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'created')
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(3);

  if (error || !data || data.length === 0) {
    return { unlockedCount: 0, checkedCount: 0 };
  }

  let unlockedCount = 0;
  let checkedCount = 0;

  for (const pending of data as PaymentRecord[]) {
    checkedCount += 1;
    try {
      const attempts = await fetchRazorpayOrderPayments(pending.razorpay_order_id);
      const fulfillable = selectFulfillableRazorpayPayment(attempts);
      if (fulfillable) {
        const result = await fulfillRazorpayPayment({
          orderId: pending.razorpay_order_id,
          paymentId: fulfillable.id,
          via: 'order_sync',
          expectedUserId: userId,
        });
        if (!result.alreadyFulfilled) {
          unlockedCount += 1;
        }
        continue;
      }

      const failureReason = findLatestFailureReason(attempts);
      if (failureReason) {
        const sortedFailed = [...attempts].sort(
          (a, b) => (b.created_at ?? 0) - (a.created_at ?? 0)
        );
        await markRazorpayPaymentFailed({
          orderId: pending.razorpay_order_id,
          paymentId: sortedFailed[0]?.id ?? null,
          reason: failureReason,
        });
      }
    } catch (err) {
      console.error(
        '[razorpay] order sync failed for order',
        pending.razorpay_order_id,
        err instanceof Error ? err.message : err
      );
    }
  }

  return { unlockedCount, checkedCount };
}
