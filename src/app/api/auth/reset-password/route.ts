import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/auth';
import { createSupabaseRouteClient, isSupabaseAuthConfigured } from '@/lib/supabase';
import { resetPasswordSchema } from '@/lib/validation';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!isSupabaseAuthConfigured()) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  }

  const { supabase, cookiesJar } = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized: open the reset link from your email again.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid password.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (updateError) {
    return NextResponse.json(
      { error: updateError.message || 'Could not update password.' },
      { status: 400 }
    );
  }

  const response = NextResponse.json({ ok: true });
  return cookiesJar.applyToResponse(response);
}
