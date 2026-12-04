import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { generateRecommendedKeywordsFromGemini } from '@/lib/gemini';
import { checkKeywordRateLimit } from '@/lib/rate-limit';
import { recommendKeywordsSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const rateLimit = checkKeywordRateLimit(`kw:${auth.context.user.id}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many keyword suggestion requests. Please wait a few minutes.' },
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

  const parsed = recommendKeywordsSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Store name and category are required.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const keywords = await generateRecommendedKeywordsFromGemini(parsed.data);
    return NextResponse.json({ keywords });
  } catch (error) {
    console.error('POST /api/admin/keywords failed:', error);
    return NextResponse.json(
      { error: 'Could not suggest keywords right now. You can type them manually.' },
      { status: 500 }
    );
  }
}
