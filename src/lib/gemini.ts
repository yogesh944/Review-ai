import { GoogleGenAI, Type } from '@google/genai';
import { SYSTEM_INSTRUCTION } from './review-postcheck';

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

export async function generateReviewFromGemini(userMessage: string): Promise<string> {
  const model = process.env.GEMINI_MODEL;
  if (!model) {
    throw new Error('Missing GEMINI_MODEL environment variable.');
  }

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model,
    contents: userMessage,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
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
