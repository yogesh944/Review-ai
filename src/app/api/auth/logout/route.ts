import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/auth';
import { createSupabaseRouteClient } from '@/lib/supabase';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (supabase) {
    await supabase.auth.signOut().catch((err) => {
      console.error('Supabase signOut error:', err);
    });
  }

  const response = NextResponse.json({ ok: true });
  return cookiesJar.applyToResponse(response);
}
