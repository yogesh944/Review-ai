import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { checkOnboardingRateLimit } from '@/lib/rate-limit';
import { getSupabaseAdmin } from '@/lib/supabase';
import { onboardingSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const { user } = auth.context;
  const limitStatus = checkOnboardingRateLimit(`onboard:${user.id}`);
  if (!limitStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many profile updates. Please wait a minute.' },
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

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Please fill in your brand details.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const { user, isSuperAdmin, planState } = auth.context;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('profiles')
      .update({
        brand_name: parsed.data.brand_name,
        brand_category: parsed.data.brand_category,
        city: parsed.data.city,
        country: parsed.data.country,
        onboarding_completed: true,
        last_seen_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }

    const redirectTo = isSuperAdmin
      ? '/super-admin'
      : planState.hasAccess
        ? '/admin'
        : '/billing';

    return NextResponse.json({ ok: true, profile: data, redirectTo });
  } catch (error) {
    console.error('POST /api/onboarding failed:', error);
    return NextResponse.json({ error: 'Failed to save brand profile.' }, { status: 500 });
  }
}
