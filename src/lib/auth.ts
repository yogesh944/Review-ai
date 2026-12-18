import type { User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import {
  canAccessSuperAdmin,
  isConfiguredSuperAdminEmail,
  isSameOriginRequest,
  isUserEmailVerified,
  parseSuperAdminEmails,
  resolveSafeOrigin,
  sanitizeRedirectPath,
} from './auth-utils';
import { getEffectivePlanState, getMembershipEntitlements } from './billing';
import {
  createSupabaseServerClient,
  getSupabaseAdmin,
  isSupabaseAuthConfigured,
} from './supabase';
import type {
  AuthProvider,
  BrandProfile,
  EffectivePlanState,
  MembershipEntitlements,
  UserRole,
} from './types';

export {
  canAccessSuperAdmin,
  isConfiguredSuperAdminEmail,
  isSameOriginRequest,
  isUserEmailVerified,
  parseSuperAdminEmails,
  resolveSafeOrigin,
  sanitizeRedirectPath,
};

function cleanMetaString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

/**
 * Synchronizes a verified Supabase Auth user with public.profiles without ever
 * trusting client-supplied role values.
 */
export async function ensureProfileForUser(user: User): Promise<BrandProfile> {
  const supabase = getSupabaseAdmin();
  const email = (user.email ?? '').trim().toLowerCase();
  const provider: AuthProvider = user.app_metadata?.provider === 'google' ? 'google' : 'email';
  const emailVerified = isUserEmailVerified(user);
  const superAdminAllowed = emailVerified && isConfiguredSuperAdminEmail(email);
  const nowIso = new Date().toISOString();

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaFullName =
    cleanMetaString(meta.full_name, 100) ?? cleanMetaString(meta.name, 100);
  const metaAvatarUrl =
    cleanMetaString(meta.avatar_url, 500) ?? cleanMetaString(meta.picture, 500);
  const metaBrandName = cleanMetaString(meta.brand_name, 120);
  const metaBrandCategory = cleanMetaString(meta.brand_category, 80);
  const metaCity = cleanMetaString(meta.city, 80);
  const metaCountry = cleanMetaString(meta.country, 80);

  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to load user profile: ${fetchError.message}`);
  }

  const desiredRole: UserRole = superAdminAllowed ? 'superadmin' : 'brand';

  if (!existing) {
    const onboardingDone = Boolean(metaBrandName && metaBrandCategory && metaCity);
    const insertPayload = {
      id: user.id,
      email,
      full_name: metaFullName,
      avatar_url: metaAvatarUrl,
      auth_provider: provider,
      brand_name: metaBrandName,
      brand_category: metaBrandCategory,
      city: metaCity,
      country: metaCountry,
      role: desiredRole,
      onboarding_completed: onboardingDone,
      last_seen_at: nowIso,
    };

    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .upsert(insertPayload, { onConflict: 'id' })
      .select('*')
      .single();

    if (insertError) {
      throw new Error(`Failed to create user profile: ${insertError.message}`);
    }

    return created as BrandProfile;
  }

  const current = existing as BrandProfile;
  const nextBrandName = current.brand_name ?? metaBrandName;
  const nextBrandCategory = current.brand_category ?? metaBrandCategory;
  const nextCity = current.city ?? metaCity;
  const nextCountry = current.country ?? metaCountry;
  const nextOnboardingDone =
    current.onboarding_completed || Boolean(nextBrandName && nextBrandCategory && nextCity);

  const { data: updated, error: updateError } = await supabase
    .from('profiles')
    .update({
      email,
      full_name: current.full_name ?? metaFullName,
      avatar_url: current.avatar_url ?? metaAvatarUrl,
      auth_provider: provider,
      brand_name: nextBrandName,
      brand_category: nextBrandCategory,
      city: nextCity,
      country: nextCountry,
      role: desiredRole,
      onboarding_completed: nextOnboardingDone,
      last_seen_at: nowIso,
    })
    .eq('id', user.id)
    .select('*')
    .single();

  if (updateError) {
    throw new Error(`Failed to sync user profile: ${updateError.message}`);
  }

  return updated as BrandProfile;
}

export interface AuthenticatedSessionContext {
  user: User;
  profile: BrandProfile;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  planState: EffectivePlanState;
  entitlements: MembershipEntitlements;
}

/**
 * Loads the currently authenticated brand/superadmin session inside Server Components.
 * Always calls supabase.auth.getUser() so the JWT is cryptographically verified server-side.
 */
export async function getAuthenticatedSessionContext(): Promise<AuthenticatedSessionContext | null> {
  if (!isSupabaseAuthConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const profile = await ensureProfileForUser(user);
  const emailVerified = isUserEmailVerified(user);
  const superAdmin = canAccessSuperAdmin(profile, emailVerified);
  const planState = getEffectivePlanState(profile, superAdmin);
  const entitlements = getMembershipEntitlements(profile.plan_tier, superAdmin, profile.plan_status);

  return {
    user,
    profile,
    emailVerified,
    isSuperAdmin: superAdmin,
    planState,
    entitlements,
  };
}

export type AuthGuardResult =
  | { ok: true; context: AuthenticatedSessionContext }
  | { ok: false; response: NextResponse };

export async function requireAuthenticatedBrand(request: Request): Promise<AuthGuardResult> {
  if (!isSameOriginRequest(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden: cross-origin request blocked.' },
        { status: 403 }
      ),
    };
  }

  if (!isSupabaseAuthConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication is not configured on the server.' },
        { status: 503 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 }),
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  try {
    const profile = await ensureProfileForUser(user);
    const emailVerified = isUserEmailVerified(user);
    const superAdmin = canAccessSuperAdmin(profile, emailVerified);
    const planState = getEffectivePlanState(profile, superAdmin);
    const entitlements = getMembershipEntitlements(profile.plan_tier, superAdmin, profile.plan_status);
    return {
      ok: true,
      context: {
        user,
        profile,
        emailVerified,
        isSuperAdmin: superAdmin,
        planState,
        entitlements,
      },
    };
  } catch (err) {
    console.error('Failed to resolve authenticated brand profile:', err);
    return {
      ok: false,
      response: NextResponse.json({ error: 'Failed to verify user profile.' }, { status: 500 }),
    };
  }
}

export async function requirePaidBrand(request: Request): Promise<AuthGuardResult> {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth;

  if (!auth.context.planState.hasAccess) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: auth.context.planState.isExpired
            ? 'Your BizReviews plan has expired. Renew in Billing to unlock your Brand Desk and Store QR.'
            : 'Please purchase a BizReviews plan in Billing to access your Brand Desk.',
          code: 'PLAN_REQUIRED',
          planStatus: auth.context.planState.status,
        },
        { status: 402 }
      ),
    };
  }

  return auth;
}

export async function requireSuperAdmin(request: Request): Promise<AuthGuardResult> {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth;

  if (!auth.context.isSuperAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden: platform admin access required.' },
        { status: 403 }
      ),
    };
  }

  return auth;
}
