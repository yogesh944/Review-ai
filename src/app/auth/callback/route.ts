import { NextResponse } from 'next/server';
import {
  canAccessSuperAdmin,
  ensureProfileForUser,
  isUserEmailVerified,
  resolveSafeOrigin,
  sanitizeRedirectPath,
} from '@/lib/auth';
import { getEffectivePlanState } from '@/lib/billing';
import { isSchemaMigrationMissingError } from '@/lib/stores';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';

export async function GET(request: Request) {
  const origin = resolveSafeOrigin(request);
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/admin');

  if (oauthError) {
    return NextResponse.redirect(new URL('/login?error=oauth_denied', origin));
  }

  if (!isSupabaseAuthConfigured() || !code) {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.redirect(new URL('/login?error=auth_not_configured', origin));
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    console.error('OAuth code exchange failed:', exchangeError.message);
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.email) {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin));
  }

  if (nextPath === '/reset-password') {
    return cookiesJar.applyToResponse(NextResponse.redirect(new URL('/reset-password', origin)));
  }

  try {
    const profile = await ensureProfileForUser(user);
    const emailVerified = isUserEmailVerified(user);
    const isSuperAdmin = canAccessSuperAdmin(profile, emailVerified);
    const planState = getEffectivePlanState(profile, isSuperAdmin);

    let destination = '/admin';
    if (!profile.onboarding_completed) {
      destination = '/onboarding';
    } else if (nextPath === '/super-admin' && isSuperAdmin) {
      destination = '/super-admin';
    } else if (!planState.hasAccess) {
      destination = '/billing';
    } else if (nextPath !== '/onboarding') {
      destination = nextPath;
    }

    return cookiesJar.applyToResponse(NextResponse.redirect(new URL(destination, origin)));
  } catch (error) {
    if (isSchemaMigrationMissingError(error)) {
      return cookiesJar.applyToResponse(NextResponse.redirect(new URL('/admin', origin)));
    }
    console.error('Auth callback profile sync failed:', error);
    await supabase.auth.signOut().catch(() => {});
    return cookiesJar.applyToResponse(NextResponse.redirect(new URL('/login?error=profile_sync', origin)));
  }
}
