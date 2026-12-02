import type { Language } from './types';

export const SYSTEM_INSTRUCTION =
  "You help a real customer put their genuine experience into words for a Google review. Write in first person as the customer, in simple, natural, human wording, never marketing language. Match the sentiment to the star rating: 1-2 stars calm, factual and constructive with no insults or accusations; 3 stars balanced; 4-5 stars warm and positive. The customer gave only a star rating, so keep claims general. Never invent specific facts such as dish names, staff names, prices, dates, wait times or events. Focus on the given angle in general terms. You may mention the business name once. You may include at most ONE service or city keyword from the optional keyword list, and only if it fits naturally. Never list keywords. Do not mention discounts or incentives, and never mention AI. No emojis. Write 2-3 sentences. Write in the requested language; for 'hinglish' use Roman-script Hindi mixed with English the way people text. Make the wording clearly different from the previous reviews listed.";

export function buildUserMessage(params: {
  name: string;
  category: string;
  city: string | null;
  rating: number;
  angle: string;
  keywords: string[];
  language: Language;
  recentSuggestions: string[];
  seed: string;
}): string {
  const cityPart = params.city?.trim() ? ` in ${params.city.trim()}` : '';
  const keywordsPart =
    params.keywords.length > 0 ? params.keywords.join(', ') : 'none';
  const languagePart =
    params.language === 'en'
      ? 'English'
      : params.language === 'hi'
        ? 'Hindi'
        : 'hinglish';
  const recentPart =
    params.recentSuggestions.length > 0
      ? params.recentSuggestions.map((item, idx) => `${idx + 1}. ${item}`).join('\n')
      : 'none';

  return `Business: ${params.name} (${params.category})${cityPart}
Star rating: ${params.rating}/5
Angle to focus on: ${params.angle}
Optional keywords: ${keywordsPart}
Language: ${languagePart}
Previous reviews to avoid repeating: ${recentPart}
Random seed: ${params.seed}`;
}

const URL_PROTOCOL_RE = /(?:https?:\/\/|www\.)\S+/i;
const BARE_DOMAIN_RE =
  /\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|in|co|io|ai|biz|info|me|app|dev|xyz)\b/i;
const PHONE_CANDIDATE_RE = /\+?\d[\d\s().-]{5,}\d/g;
const AI_WORD_RE = /\b(?:ai|a\.i\.|generated)\b/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForSimilarity(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(normalized: string): string[] {
  return normalized ? normalized.split(' ') : [];
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function buildBigrams(tokens: string[]): Set<string> {
  const bigrams = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return bigrams;
}

export function isTooSimilar(candidate: string, previous: string): boolean {
  const normA = normalizeForSimilarity(candidate);
  const normB = normalizeForSimilarity(previous);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = tokenize(normA);
  const tokensB = tokenize(normB);

  const wordJaccard = jaccardSimilarity(new Set(tokensA), new Set(tokensB));
  if (wordJaccard >= 0.58) return true;

  if (tokensA.length >= 5 && tokensB.length >= 5) {
    const bigramJaccard = jaccardSimilarity(buildBigrams(tokensA), buildBigrams(tokensB));
    if (bigramJaccard >= 0.38) return true;
  }

  return false;
}

export function containsPhoneNumber(text: string): boolean {
  const matches = text.match(PHONE_CANDIDATE_RE);
  if (!matches) return false;
  return matches.some((m) => m.replace(/\D/g, '').length >= 7);
}

export function hasRepeatedKeyword(text: string, keywords: string[]): boolean {
  for (const rawKw of keywords) {
    const kw = rawKw.trim();
    if (!kw) continue;

    const escaped = escapeRegex(kw);
    const startsWord = /^[\p{L}\p{N}]/u.test(kw);
    const endsWord = /[\p{L}\p{N}]$/u.test(kw);
    const pattern = `${startsWord ? '\\b' : ''}${escaped}${endsWord ? '\\b' : ''}`;
    const re = new RegExp(pattern, 'giu');
    const matches = text.match(re);
    if (matches && matches.length > 1) {
      return true;
    }
  }
  return false;
}

export type PostCheckResult =
  | { valid: true }
  | {
      valid: false;
      reason: 'empty' | 'url' | 'phone' | 'ai_mention' | 'repeated_keyword' | 'too_similar';
    };

export function validateReviewText(
  text: string,
  options: { keywords: string[]; recentSuggestions: string[] }
): PostCheckResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, reason: 'empty' };
  }

  if (URL_PROTOCOL_RE.test(trimmed) || BARE_DOMAIN_RE.test(trimmed)) {
    return { valid: false, reason: 'url' };
  }

  if (containsPhoneNumber(trimmed)) {
    return { valid: false, reason: 'phone' };
  }

  if (AI_WORD_RE.test(trimmed)) {
    return { valid: false, reason: 'ai_mention' };
  }

  if (hasRepeatedKeyword(trimmed, options.keywords)) {
    return { valid: false, reason: 'repeated_keyword' };
  }

  for (const prev of options.recentSuggestions) {
    if (isTooSimilar(trimmed, prev)) {
      return { valid: false, reason: 'too_similar' };
    }
  }

  return { valid: true };
}
