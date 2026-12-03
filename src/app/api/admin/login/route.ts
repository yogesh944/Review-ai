import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  verifyAdminPassword,
} from '@/lib/auth';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  recordFailedLoginAttempt,
} from '@/lib/rate-limit';
import { adminLoginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json(
      { error: 'Server is missing ADMIN_PASSWORD configuration.' },
      { status: 500 }
    );
  }

  const clientIp = getClientIp(request.headers);
  const limitStatus = checkLoginRateLimit(clientIp);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many failed login attempts. Please try again later.' },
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

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
  }

  const ok = await verifyAdminPassword(parsed.data.password);
  if (!ok) {
    const afterFailure = recordFailedLoginAttempt(clientIp);
    if (!afterFailure.allowed) {
      return NextResponse.json(
        { error: 'Too many failed login attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(afterFailure.retryAfterSeconds) },
        }
      );
    }
    return NextResponse.json({ error: 'Invalid password.' }, { status: 401 });
  }

  clearLoginFailures(clientIp);

  const token = await createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
