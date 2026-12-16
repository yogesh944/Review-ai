import { NextResponse } from 'next/server';
import {
  canAccessSuperAdmin,
  ensureProfileForUser,
  isSameOriginRequest,
  isUserEmailVerified,
  resolveSafeOrigin,
} from '@/lib/auth';
import { getEffectivePlanState } from '@/lib/billing';
import { checkSignupRateLimit, getClientIp } from '@/lib/rate-limit';
import { isSchemaMigrationMissingError } from '@/lib/stores';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';
import { authEmailSignupSchema } from '@/lib/validation';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.json(
      { error: 'Supabase Auth is not configured. Add NEXT_PUBLIC_SUPABASE_ANON_KEY to environment variables.' },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request.headers);
  const limitStatus = checkSignupRateLimit(`signup:${clientIp}`);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many signup requests from this network. Please wait before trying again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limitStatus.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = authEmailSignupSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Please fill in all required registration fields.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { email, password, full_name, brand_name, brand_category, city, country } = parsed.data;
  const origin = resolveSafeOrigin(request);

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        full_name: full_name ?? null,
        brand_name,
        brand_category,
        city,
        country: country ?? null,
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in instead.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: error.message || 'Unable to register account.' },
      { status: 400 }
    );
  }

  // Supabase returns identities: [] when an already-confirmed email registers again (anti-enumeration).
  // Never overwrite an existing user's profile on an unauthenticated duplicate signup attempt.
  const isDuplicateObfuscated =
    Boolean(data.user) && Array.isArray(data.user?.identities) && data.user!.identities!.length === 0;

  let redirectTo = '/billing';
  if (!isDuplicateObfuscated && data.user) {
    try {
      const profile = await ensureProfileForUser(data.user);
      const emailVerified = isUserEmailVerified(data.user);
      const superAdmin = canAccessSuperAdmin(profile, emailVerified);
      if (superAdmin) {
        redirectTo = '/super-admin';
      } else if (getEffectivePlanState(profile, false).hasAccess) {
        redirectTo = '/admin';
      }
    } catch (err) {
      if (!isSchemaMigrationMissingError(err)) {
        console.error('Signup profile sync failed:', err);
      }
    }
  }

  if (data.session) {
    const response = NextResponse.json({
      ok: true,
      needsEmailVerification: false,
      redirectTo,
    });
    return cookiesJar.applyToResponse(response);
  }

  const response = NextResponse.json({
    ok: true,
    needsEmailVerification: true,
    message:
      'Account created! Please check your email inbox and click the confirmation link to activate your brand dashboard.',
  });
  return cookiesJar.applyToResponse(response);
}
