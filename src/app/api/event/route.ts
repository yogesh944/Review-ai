import { NextResponse } from 'next/server';
import { getStoreBySlug, logEvent } from '@/lib/stores';
import { eventInputSchema } from '@/lib/validation';

export async function POST(request: Request) {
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
    const store = await getStoreBySlug(parsed.data.slug);
    if (!store) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    await logEvent(store.id, parsed.data.type, parsed.data.rating ?? null);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/event failed:', error);
    return NextResponse.json({ error: 'Failed to log event.' }, { status: 500 });
  }
}
