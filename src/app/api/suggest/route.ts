import { NextResponse } from 'next/server';
import { pickAngleAndSeed } from '@/lib/angles';
import { generateReviewFromGemini } from '@/lib/gemini';
import { checkSuggestRateLimit, getClientIp } from '@/lib/rate-limit';
import { buildUserMessage, validateReviewText } from '@/lib/review-postcheck';
import {
  countMonthlySuggestions,
  getRecentSuggestions,
  getStoreBySlug,
  logEvent,
  saveRecentSuggestion,
} from '@/lib/stores';
import { suggestInputSchema } from '@/lib/validation';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = suggestInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please select a valid star rating (1 to 5) and language.' },
      { status: 400 }
    );
  }

  const { slug, rating, language } = parsed.data;

  // Step b: Rate limit 10 requests per IP per 10 minutes
  const clientIp = getClientIp(request.headers);
  const rateLimit = checkSuggestRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          'You have generated several suggestions recently. Please wait a few minutes or write your own review.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    // Step a: Load store & check monthly quota
    const store = await getStoreBySlug(slug);
    if (!store) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    const monthlyCount = await countMonthlySuggestions(store.id);
    if (monthlyCount >= store.monthly_quota) {
      return NextResponse.json(
        {
          error:
            'This store has reached its monthly review suggestion limit. You can still write your own review directly on Google.',
        },
        { status: 429 }
      );
    }

    // Step c: Load last 8 recent suggestions for the store
    const recentSuggestions = await getRecentSuggestions(store.id, 8);
    const keywords = Array.isArray(store.keywords) ? store.keywords : [];

    // Steps d-f: Generate & post-check (regenerate at most once on post-check failure)
    let finalReview: string | null = null;
    let lastAngle: string | undefined;

    for (let attempt = 0; attempt < 2; attempt++) {
      const { angle, seed } = pickAngleAndSeed(store.category, lastAngle);
      lastAngle = angle;

      const userMessage = buildUserMessage({
        name: store.name,
        category: store.category,
        city: store.city,
        rating,
        angle,
        keywords,
        language,
        recentSuggestions,
        seed,
      });

      const candidate = await generateReviewFromGemini(userMessage);
      const check = validateReviewText(candidate, {
        keywords,
        recentSuggestions,
      });

      if (check.valid) {
        finalReview = candidate.trim();
        break;
      }
    }

    if (!finalReview) {
      return NextResponse.json(
        {
          error:
            "We couldn't generate a fresh suggestion right now. Please tap Regenerate or write a quick note in your own words.",
        },
        { status: 502 }
      );
    }

    // Step g: Save in recent_suggestions (keep latest 20), log 'suggest' event, return { review }
    await saveRecentSuggestion(store.id, finalReview, 20);
    await logEvent(store.id, 'suggest', rating);

    return NextResponse.json({ review: finalReview });
  } catch (error) {
    console.error('POST /api/suggest failed:', error);
    return NextResponse.json(
      {
        error:
          'Something went wrong while drafting a suggestion. Please tap Regenerate to try again.',
      },
      { status: 500 }
    );
  }
}
