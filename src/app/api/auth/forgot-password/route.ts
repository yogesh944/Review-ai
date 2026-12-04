import { NextResponse } from 'next/server';
import { isSameOriginRequest, resolveSafeOrigin } from '@/lib/auth';
import { checkPasswordResetRateLimit, getClientIp } from '@/lib/rate-limit';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';
import { forgotPasswordSchema } from '@/lib/validation';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.json(
      { error: 'Supabase Auth is not configured.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  const clientIp = getClientIp(request.headers);
  const ipLimit = checkPasswordResetRateLimit(`reset:ip:${clientIp}`);
  const emailLimit = checkPasswordResetRateLimit(`reset:email:${parsed.data.email}`);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const retryAfter = Math.max(ipLimit.retryAfterSeconds, emailLimit.retryAfterSeconds);
    return NextResponse.json(
      { error: 'Please wait a few minutes before requesting another password reset email.' },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfter || 60) },
      }
    );
  }

  const { supabase } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  }

  const origin = resolveSafeOrigin(request);
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    console.error('Password reset request error:', error.message);
  }

  // Always return generic success message to prevent email enumeration.
  return NextResponse.json({
    ok: true,
    message: 'If an account exists for that email address, a password reset link has been sent.',
  });
}
