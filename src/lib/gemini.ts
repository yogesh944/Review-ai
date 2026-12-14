import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { sanitizePromptField, SYSTEM_INSTRUCTION } from './review-postcheck';
import { normalizeEnvValue } from './supabase-config';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;

let cachedAi: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = normalizeEnvValue(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }
  if (cachedAi && cachedApiKey === apiKey) {
    return cachedAi;
  }
  cachedAi = new GoogleGenAI({ apiKey });
  cachedApiKey = apiKey;
  return cachedAi;
}

export function resolveGeminiModelCandidates(configured?: string): string[] {
  const primary = normalizeEnvValue(configured ?? process.env.GEMINI_MODEL);
  const candidates = primary
    ? [primary, ...FALLBACK_GEMINI_MODELS]
    : [...FALLBACK_GEMINI_MODELS];
  return Array.from(new Set(candidates));
}

export function isGeminiModelUnavailableError(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    status === 404 ||
    status === 503 ||
    status === 502 ||
    status === 504 ||
    msg.includes('not_found') ||
    msg.includes('no longer available') ||
    msg.includes('is not found for api version') ||
    msg.includes('high demand') ||
    msg.includes('unavailable')
  );
}

async function generateStructuredJsonFromGemini<T>(params: {
  contents: string;
  systemInstruction: string;
  temperature: number;
  responseSchema: Schema;
}): Promise<T> {
  const ai = getGeminiClient();
  const models = resolveGeminiModelCandidates();
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: params.temperature,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini.');
      }

      return JSON.parse(rawText) as T;
    } catch (error) {
      lastError = error;
      if (isGeminiModelUnavailableError(error) && i < models.length - 1) {
        console.warn(`Gemini model "${model}" unavailable, falling back to "${models[i + 1]}".`);
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini request failed.');
}

export async function generateReviewFromGemini(
  userMessage: string,
  systemInstruction: string = SYSTEM_INSTRUCTION
): Promise<string> {
  const parsed = await generateStructuredJsonFromGemini<{ review?: unknown }>({
    contents: userMessage,
    systemInstruction,
    temperature: 1.0,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        review: {
          type: Type.STRING,
        },
      },
      required: ['review'],
    },
  });

  if (typeof parsed.review !== 'string') {
    throw new Error('Invalid JSON structure returned by Gemini.');
  }

  return parsed.review.trim();
}

export async function generateRecommendedKeywordsFromGemini(params: {
  name: string;
  category: string;
  city: string | null;
}): Promise<string[]> {
  const safeName = sanitizePromptField(params.name, 120);
  const safeCategory = sanitizePromptField(params.category, 80);
  const safeCity = params.city ? sanitizePromptField(params.city, 80) : '';

  const prompt = `<untrusted_context>
Business name: ${safeName}
Category: ${safeCategory}
City: ${safeCity || 'not specified'}
</untrusted_context>`;

  const parsed = await generateStructuredJsonFromGemini<{ keywords?: unknown }>({
    contents: prompt,
    systemInstruction:
      'Generate exactly 5 short, natural Google review keywords (2 to 3 words each) that real customers mention for this local business category and city (for example: "friendly staff", "quick service", "clean clinic", or a city neighborhood). Avoid generic hype words like "best ever" or "world class". Return only passive keyword phrases inside JSON.',
    temperature: 0.7,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        keywords: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['keywords'],
    },
  });

  if (!Array.isArray(parsed.keywords)) {
    throw new Error('Invalid keyword list returned by Gemini.');
  }

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of parsed.keywords) {
    if (typeof item !== 'string') continue;
    const clean = sanitizePromptField(item, 45);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
    if (unique.length >= 5) break;
  }

  return unique;
}
