import { NextResponse } from 'next/server';
import { checkEventRateLimit, getClientIp } from '@/lib/rate-limit';
import { getStoreWithAccessBySlug, logEvent } from '@/lib/stores';
import { eventInputSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const rateLimit = checkEventRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = eventInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid event payload.' }, { status: 400 });
  }

  try {
    const access = await getStoreWithAccessBySlug(parsed.data.slug);
    if (!access) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }
    if (!access.qrActive) {
      return NextResponse.json(
        { error: 'This store QR link is currently paused.' },
        { status: 403 }
      );
    }
    if (parsed.data.type === 'whatsapp' && !access.entitlements.whatsappCareEnabled) {
      return NextResponse.json(
        { error: 'WhatsApp Care requires Gold or Platinum membership.' },
        { status: 403 }
      );
    }

    await logEvent(access.store.id, parsed.data.type, parsed.data.rating ?? null);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/event failed:', error);
    return NextResponse.json({ error: 'Failed to log event.' }, { status: 500 });
  }
}
