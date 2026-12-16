import { NextResponse } from 'next/server';
import {
  canAccessSuperAdmin,
  ensureProfileForUser,
  isSameOriginRequest,
  isUserEmailVerified,
} from '@/lib/auth';
import { getEffectivePlanState } from '@/lib/billing';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  recordFailedLoginAttempt,
} from '@/lib/rate-limit';
import { isSchemaMigrationMissingError } from '@/lib/stores';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';
import { authEmailLoginSchema } from '@/lib/validation';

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = authEmailLoginSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Enter a valid email and password.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const clientIp = getClientIp(request.headers);
  const ipKey = `login:ip:${clientIp}`;
  const accountKey = `login:acct:${clientIp}:${email}`;

  const ipStatus = checkLoginRateLimit(ipKey);
  const accountStatus = checkLoginRateLimit(accountKey);
  if (!ipStatus.allowed || !accountStatus.allowed) {
    const retryAfter = Math.max(ipStatus.retryAfterSeconds, accountStatus.retryAfterSeconds);
    return NextResponse.json(
      { error: 'Too many failed sign-in attempts. Please wait a few minutes or use Google sign-in.' },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfter || 60) },
      }
    );
  }

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    recordFailedLoginAttempt(ipKey);
    const afterAccount = recordFailedLoginAttempt(accountKey);

    if (error?.message?.toLowerCase().includes('email not confirmed')) {
      return NextResponse.json(
        { error: 'Please verify your email via the link sent to your inbox before signing in.' },
        { status: 403 }
      );
    }

    if (!afterAccount.allowed) {
      return NextResponse.json(
        { error: 'Too many failed sign-in attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(afterAccount.retryAfterSeconds) },
        }
      );
    }

    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  clearLoginFailures(ipKey);
  clearLoginFailures(accountKey);

  let redirectTo = '/admin';
  try {
    const profile = await ensureProfileForUser(data.user);
    const emailVerified = isUserEmailVerified(data.user);
    const isSuperAdmin = canAccessSuperAdmin(profile, emailVerified);
    const planState = getEffectivePlanState(profile, isSuperAdmin);

    if (isSuperAdmin) {
      redirectTo = '/super-admin';
    } else if (!profile.onboarding_completed) {
      redirectTo = '/onboarding';
    } else if (!planState.hasAccess) {
      redirectTo = '/billing';
    }
  } catch (err) {
    if (!isSchemaMigrationMissingError(err)) {
      console.error('Login profile sync failed:', err);
    }
  }

  const response = NextResponse.json({ ok: true, redirectTo });
  return cookiesJar.applyToResponse(response);
}
