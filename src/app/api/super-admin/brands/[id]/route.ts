import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isConfiguredSuperAdminEmail, requireSuperAdmin } from '@/lib/auth';
import {
  computeNewPlanExpiry,
  getBillingPlan,
  getMembershipEntitlements,
} from '@/lib/billing';
import { getSuperAdminBrandDetail } from '@/lib/stores';
import { getSupabaseAdmin } from '@/lib/supabase';
import type { PlanTier } from '@/lib/types';
import { superAdminBrandAccessSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const uuidSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid brand profile ID.' }, { status: 400 });
  }

  try {
    const detail = await getSuperAdminBrandDetail(id);
    if (!detail) {
      return NextResponse.json({ error: 'Brand profile not found.' }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    console.error('GET /api/super-admin/brands/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to load brand profile details.' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid brand profile ID.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = superAdminBrandAccessSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid access action.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: target, error: loadErr } = await supabase
      .from('profiles')
      .select('id, email, role, plan_expires_at, plan_tier')
      .eq('id', id)
      .maybeSingle();

    if (loadErr) throw new Error(loadErr.message);
    if (!target) {
      return NextResponse.json({ error: 'Brand profile not found.' }, { status: 404 });
    }

    if (target.role === 'superadmin' && isConfiguredSuperAdminEmail(target.email as string)) {
      return NextResponse.json(
        { error: 'Cannot alter billing access on a configured super-admin account.' },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();

    if (parsed.data.action === 'revoke_access') {
      const { data: updated, error: updateErr } = await supabase
        .from('profiles')
        .update({
          plan_status: 'expired',
          plan_expires_at: nowIso,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (updateErr) throw new Error(updateErr.message);
      return NextResponse.json({ ok: true, profile: updated });
    }

    const plan = parsed.data.planTier ? getBillingPlan(parsed.data.planTier) : null;
    const durationDays = plan?.durationDays ?? parsed.data.durationDays;

    const nextExpiresAt =
      typeof durationDays === 'number'
        ? computeNewPlanExpiry(target.plan_expires_at as string | null, durationDays).expiresAtIso
        : null;

    const nextPlanTier = plan?.id ?? (target.plan_tier as string | null) ?? null;

    const { data: updated, error: updateErr } = await supabase
      .from('profiles')
      .update({
        plan_status: 'comped',
        plan_tier: nextPlanTier,
        plan_expires_at: nextExpiresAt,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (updateErr) throw new Error(updateErr.message);

    const entitlements = getMembershipEntitlements(
      nextPlanTier as PlanTier | null,
      false,
      'comped'
    );
    await supabase
      .from('stores')
      .update({ monthly_quota: entitlements.monthlyQuota })
      .eq('owner_id', id);

    return NextResponse.json({ ok: true, profile: updated });
  } catch (error) {
    console.error('PATCH /api/super-admin/brands/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to update brand plan access.' }, { status: 500 });
  }
}
