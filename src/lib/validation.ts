import { z } from 'zod';
import { isValidGooglePlaceOrUrl } from './google-review';
import { normalizeAccentColor, slugify } from './slug';

export const suggestInputSchema = z.object({
  slug: z.string().trim().min(1, 'Store slug is required').max(120),
  rating: z.number().int().min(1).max(5),
  language: z.enum(['en', 'hi', 'hinglish']),
});

export const eventInputSchema = z.object({
  slug: z.string().trim().min(1, 'Store slug is required').max(120),
  type: z.literal('copy'),
  rating: z.number().int().min(1).max(5).optional(),
});

export const storeFormSchema = z.object({
  name: z.string().trim().min(1, 'Store name is required').max(120),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(120)
    .transform((val) => slugify(val))
    .refine((val) => val.length > 0, 'Slug must contain letters or numbers'),
  category: z.string().trim().min(1, 'Category is required').max(80),
  city: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  google_place_id: z
    .string()
    .trim()
    .min(1, 'Google Place ID or review URL is required')
    .max(500, 'Google Place ID or review URL is too long')
    .refine(
      (v) => isValidGooglePlaceOrUrl(v),
      'Enter a valid Google Place ID (e.g. ChIJ...) or an https:// Google review link'
    ),
  logo_url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine(
      (v) => !v || /^https?:\/\/.+/i.test(v) || v.startsWith('/'),
      'Logo URL must start with http://, https://, or /'
    )
    .transform((v) => (v && v.length > 0 ? v : null)),
  accent_color: z
    .string()
    .trim()
    .optional()
    .default('#2563eb')
    .transform((v) => normalizeAccentColor(v)),
  keywords: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .default([])
    .transform((val) => {
      const list = Array.isArray(val) ? val : val.split(',');
      return list
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .slice(0, 25);
    }),
  monthly_quota: z.coerce.number().int().min(1).max(100000).default(500),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});
