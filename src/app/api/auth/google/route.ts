import { NextResponse } from 'next/server';
import { resolveSafeOrigin, sanitizeRedirectPath } from '@/lib/auth';
import { checkEventRateLimit, getClientIp } from '@/lib/rate-limit';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';

export async function GET(request: Request) {
  const origin = resolveSafeOrigin(request);
  const { searchParams } = new URL(request.url);
  const nextPath = sanitizeRedirectPath(searchParams.get('next'), '/admin');

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.redirect(new URL('/login?error=auth_not_configured', origin));
  }

  const clientIp = getClientIp(request.headers);
  const rateLimit = checkEventRateLimit(`oauth:${clientIp}`);
  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL('/login?error=rate_limited', origin));
  }

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.redirect(new URL('/login?error=auth_not_configured', origin));
  }

  const callbackUrl = new URL('/auth/callback', origin);
  if (nextPath !== '/admin') {
    callbackUrl.searchParams.set('next', nextPath);
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: callbackUrl.toString(),
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error || !data?.url) {
    console.error('Google OAuth start error:', error);
    return NextResponse.redirect(new URL('/login?error=oauth_start_failed', origin));
  }

  const response = NextResponse.redirect(data.url);
  return cookiesJar.applyToResponse(response);
}
