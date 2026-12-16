import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { getBillingPlan } from '@/lib/billing';
import { checkBillingOrderRateLimit } from '@/lib/rate-limit';
import { createRazorpayOrder, getRazorpayConfig } from '@/lib/razorpay';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createBillingOrderSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const { user, profile, emailVerified } = auth.context;
  if (!emailVerified) {
    return NextResponse.json(
      { error: 'Please verify your email address before purchasing a plan.' },
      { status: 403 }
    );
  }

  const rateLimit = checkBillingOrderRateLimit(`bill:${user.id}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many checkout attempts. Please wait a few minutes and try again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const cfg = getRazorpayConfig();
  if (!cfg) {
    return NextResponse.json(
      {
        error:
          'Razorpay payment keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment settings.',
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = createBillingOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please select a valid plan.' }, { status: 400 });
  }

  const plan = getBillingPlan(parsed.data.planId);
  if (!plan) {
    return NextResponse.json({ error: 'Selected plan was not found.' }, { status: 400 });
  }

  try {
    const receipt = `br_${user.id.slice(0, 8)}_${Date.now().toString(36)}`.slice(0, 40);
    const order = await createRazorpayOrder({
      amountPaise: plan.amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        user_id: user.id,
        email: profile.email,
        plan_tier: plan.id,
        duration_days: String(plan.durationDays),
      },
    });

    const supabase = getSupabaseAdmin();
    const { error: insertErr } = await supabase.from('payments').insert({
      user_id: user.id,
      plan_tier: plan.id,
      amount_paise: plan.amountPaise,
      currency: 'INR',
      duration_days: plan.durationDays,
      razorpay_order_id: order.id,
      status: 'created',
    });

    if (insertErr) {
      throw new Error(`Failed to record billing order: ${insertErr.message}`);
    }

    return NextResponse.json({
      orderId: order.id,
      amount: plan.amountPaise,
      currency: 'INR',
      keyId: cfg.keyId,
      plan: {
        id: plan.id,
        name: plan.name,
        durationDays: plan.durationDays,
        priceInr: plan.priceInr,
      },
      prefill: {
        name: profile.full_name || profile.brand_name || '',
        email: profile.email,
      },
    });
  } catch (error) {
    console.error('POST /api/billing/create-order failed:', error);
    return NextResponse.json(
      { error: 'Could not start Razorpay checkout right now. Please try again.' },
      { status: 500 }
    );
  }
}
