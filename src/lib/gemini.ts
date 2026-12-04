import { GoogleGenAI, Type } from '@google/genai';
import { sanitizePromptField, SYSTEM_INSTRUCTION } from './review-postcheck';

let cachedAi: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (cachedAi) return cachedAi;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }
  cachedAi = new GoogleGenAI({ apiKey });
  return cachedAi;
}

function getGeminiModel(): string {
  const model = process.env.GEMINI_MODEL;
  if (!model) {
    throw new Error('Missing GEMINI_MODEL environment variable.');
  }
  return model;
}

export async function generateReviewFromGemini(
  userMessage: string,
  systemInstruction: string = SYSTEM_INSTRUCTION
): Promise<string> {
  const model = getGeminiModel();
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model,
    contents: userMessage,
    config: {
      systemInstruction,
      temperature: 1.0,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          review: {
            type: Type.STRING,
          },
        },
        required: ['review'],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Empty response from Gemini.');
  }

  const parsed = JSON.parse(rawText) as { review?: unknown };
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
  const model = getGeminiModel();
  const ai = getGeminiClient();

  const safeName = sanitizePromptField(params.name, 120);
  const safeCategory = sanitizePromptField(params.category, 80);
  const safeCity = params.city ? sanitizePromptField(params.city, 80) : '';

  const prompt = `<untrusted_context>
Business name: ${safeName}
Category: ${safeCategory}
City: ${safeCity || 'not specified'}
</untrusted_context>`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'Generate exactly 5 short, natural Google review keywords (2 to 3 words each) that real customers mention for this local business category and city (for example: "friendly staff", "quick service", "clean clinic", or a city neighborhood). Avoid generic hype words like "best ever" or "world class". Return only passive keyword phrases inside JSON.',
      temperature: 0.7,
      responseMimeType: 'application/json',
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
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Empty response from Gemini.');
  }

  const parsed = JSON.parse(rawText) as { keywords?: unknown };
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
