import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { getEffectivePlanState } from '@/lib/billing';
import { checkBillingOrderRateLimit } from '@/lib/rate-limit';
import {
  isRazorpayConfigured,
  listPaymentsForUser,
  reconcilePendingPaymentsForUser,
} from '@/lib/razorpay';
import { getSupabaseAdmin } from '@/lib/supabase';
import type { BrandProfile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: 'Razorpay payment keys are not configured.' },
      { status: 503 }
    );
  }

  const rl = checkBillingOrderRateLimit(`sync:${auth.context.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many payment status checks. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const syncResult = await reconcilePendingPaymentsForUser(auth.context.user.id);
    const supabase = getSupabaseAdmin();
    const [{ data: freshProfile }, payments] = await Promise.all([
      supabase
        .from('profiles')
        .select('plan_status, plan_tier, plan_expires_at, paid_at')
        .eq('id', auth.context.user.id)
        .maybeSingle(),
      listPaymentsForUser(auth.context.user.id, 15),
    ]);

    const planState = getEffectivePlanState(
      (freshProfile as BrandProfile | null) ?? auth.context.profile,
      auth.context.isSuperAdmin
    );

    return NextResponse.json({
      ok: true,
      unlockedCount: syncResult.unlockedCount,
      checkedCount: syncResult.checkedCount,
      planState,
      payments,
      redirectTo: planState.hasAccess ? '/admin' : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to sync pending payments.';
    console.error('POST /api/billing/sync failed:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
