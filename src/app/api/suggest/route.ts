import { NextResponse } from 'next/server';
import { pickAngleAndSeed } from '@/lib/angles';
import { generateReviewFromGemini } from '@/lib/gemini';
import { checkSuggestRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  buildUserMessage,
  buildWhatsappFeedbackPrompt,
  SYSTEM_INSTRUCTION,
  validateReviewText,
  WHATSAPP_FEEDBACK_INSTRUCTION,
} from '@/lib/review-postcheck';
import {
  countMonthlySuggestions,
  getRecentSuggestions,
  getStoreWithAccessBySlug,
  logEvent,
  saveRecentSuggestion,
} from '@/lib/stores';
import { suggestInputSchema } from '@/lib/validation';
import { FEEDBACK_ISSUE_TAGS, getIssueTagLabel } from '@/lib/whatsapp';

const VALID_ISSUE_TAG_IDS = new Set(FEEDBACK_ISSUE_TAGS.map((t) => t.id));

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

  const { slug, rating, language, selectedKeywords, issueTags } = parsed.data;

  // Step b: Rate limit 10 requests per IP per 10 minutes
  const clientIp = getClientIp(request.headers);
  const rateLimit = checkSuggestRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          'You have generated several suggestions recently. Please wait a few minutes or write your own message.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    // Step a: Load store, verify plan access, & check monthly quota
    const access = await getStoreWithAccessBySlug(slug);
    if (!access) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }
    if (!access.qrActive) {
      return NextResponse.json(
        {
          error:
            'This store’s QR review plan has expired. Ask the store owner to renew their BizReviews plan.',
        },
        { status: 403 }
      );
    }
    const { store, entitlements } = access;

    if (!entitlements.allowedLanguages.includes(language)) {
      return NextResponse.json(
        { error: 'Hindi & Hinglish AI drafts require a Gold or Platinum membership.' },
        { status: 403 }
      );
    }

    const monthlyCount = await countMonthlySuggestions(store.id);
    if (monthlyCount >= store.monthly_quota) {
      return NextResponse.json(
        {
          error:
            'This store has reached its monthly AI suggestion limit. You can still write your own message below.',
        },
        { status: 429 }
      );
    }

    const storeKeywords = Array.isArray(store.keywords) ? store.keywords : [];
    const isLowRating = rating <= 3;
    const isWhatsappFlow = isLowRating && entitlements.whatsappCareEnabled;

    // Only allow customer-selected keywords that actually belong to this store's configured keywords
    const storeKeywordMap = new Map(
      storeKeywords.map((kw) => [kw.trim().toLowerCase(), kw.trim()])
    );
    const activeKeywords =
      selectedKeywords && selectedKeywords.length > 0
        ? selectedKeywords
            .map((kw) => storeKeywordMap.get(kw.trim().toLowerCase()))
            .filter((kw): kw is string => Boolean(kw))
            .slice(0, 5)
        : storeKeywords.slice(0, 5);

    // Map known issue tag IDs to localized labels (ignores arbitrary client strings)
    const activeIssueLabels = (issueTags ?? [])
      .filter((id) => VALID_ISSUE_TAG_IDS.has(id))
      .map((id) => getIssueTagLabel(id, language));

    // Load recent suggestions to avoid repeating phrasing
    const recentSuggestions = await getRecentSuggestions(store.id, 8);

    let finalDraft: string | null = null;
    let lastAngle: string | undefined;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { angle, seed } = pickAngleAndSeed(store.category, lastAngle);
      lastAngle = angle;

      const userMessage = isWhatsappFlow
        ? buildWhatsappFeedbackPrompt({
            name: store.name,
            category: store.category,
            city: store.city,
            rating,
            language,
            issueLabels: activeIssueLabels,
            seed,
          })
        : buildUserMessage({
            name: store.name,
            category: store.category,
            city: store.city,
            rating,
            angle,
            keywords: storeKeywords,
            selectedKeywords: activeKeywords,
            language,
            recentSuggestions,
            seed,
          });

      const candidate = await generateReviewFromGemini(
        userMessage,
        isWhatsappFlow ? WHATSAPP_FEEDBACK_INSTRUCTION : SYSTEM_INSTRUCTION
      );

      const check = validateReviewText(candidate, {
        keywords: isWhatsappFlow ? [] : activeKeywords,
        recentSuggestions: isWhatsappFlow ? [] : recentSuggestions,
        language,
      });

      if (check.valid) {
        finalDraft = candidate.trim();
        break;
      }
      console.warn(`Draft rejected on attempt ${attempt + 1} (${check.reason}) for language=${language}`);
    }

    if (!finalDraft) {
      return NextResponse.json(
        {
          error:
            "We couldn't generate a fresh suggestion right now. Please tap Regenerate or edit the text below.",
        },
        { status: 502 }
      );
    }

    if (!isWhatsappFlow) {
      await saveRecentSuggestion(store.id, finalDraft, 20);
    }
    await logEvent(store.id, 'suggest', rating);

    return NextResponse.json({ review: finalDraft });
  } catch (error) {
    console.error('POST /api/suggest failed:', error);
    return NextResponse.json(
      {
        error:
          'Something went wrong while drafting a suggestion. Please try again.',
      },
      { status: 500 }
    );
  }
}
