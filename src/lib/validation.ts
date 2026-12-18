import { z } from 'zod';
import { ALL_PLAN_TIER_IDS, CHECKOUT_PLAN_IDS } from './billing';
import { DEFAULT_BRAND_MONTHLY_QUOTA } from './constants';
import { isValidGooglePlaceOrUrl } from './google-review';
import { normalizeAccentColor, slugify } from './slug';
import { normalizeWhatsappNumber } from './whatsapp';

export const suggestInputSchema = z.object({
  slug: z.string().trim().min(1, 'Store slug is required').max(120),
  rating: z.number().int().min(1).max(5),
  language: z.enum(['en', 'hi', 'hinglish']),
  selectedKeywords: z.array(z.string().trim().min(1).max(60)).max(5).optional(),
  issueTags: z.array(z.string().trim().min(1).max(60)).max(6).optional(),
});

export const eventInputSchema = z.object({
  slug: z.string().trim().min(1, 'Store slug is required').max(120),
  type: z.enum(['copy', 'whatsapp']),
  rating: z.number().int().min(1).max(5).optional(),
});

const baseStoreShape = {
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
  whatsapp_number: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .refine(
      (v) => !v || v.trim().length === 0 || normalizeWhatsappNumber(v) !== null,
      'Enter a valid WhatsApp number with country code (8–15 digits, e.g. 919876543210)'
    )
    .transform((v) => (v && v.trim().length > 0 ? normalizeWhatsappNumber(v) : null)),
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
    .default('#edd600')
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
};

/**
 * Brand store form schema strictly strips quota and owner fields so brands cannot
 * self-escalate monthly AI limits or hijack store ownership.
 */
export const brandStoreFormSchema = z.object(baseStoreShape);

export const storeFormSchema = z.object({
  ...baseStoreShape,
  monthly_quota: z.coerce.number().int().min(1).max(100000).default(DEFAULT_BRAND_MONTHLY_QUOTA),
});

export const recommendKeywordsSchema = z.object({
  name: z.string().trim().min(1, 'Store name is required').max(120),
  category: z.string().trim().min(1, 'Category is required').max(80),
  city: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const authEmailLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
});

export const authEmailSignupSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254).transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be 72 characters or fewer'),
  full_name: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  brand_name: z.string().trim().min(1, 'Brand or company name is required').max(120),
  brand_category: z.string().trim().min(1, 'Select or enter your brand category').max(80),
  city: z.string().trim().min(1, 'City / location is required').max(80),
  country: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254).transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be 72 characters or fewer'),
});

export const onboardingSchema = z.object({
  brand_name: z.string().trim().min(1, 'Brand or company name is required').max(120),
  brand_category: z.string().trim().min(1, 'Brand category is required').max(80),
  city: z.string().trim().min(1, 'City / location is required').max(80),
  country: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const superAdminStoreUpdateSchema = z
  .object({
    monthly_quota: z.coerce.number().int().min(1).max(100000).optional(),
    owner_id: z.string().uuid('Invalid owner user ID').nullable().optional(),
  })
  .refine(
    (data) => data.monthly_quota !== undefined || data.owner_id !== undefined,
    'Provide monthly_quota or owner_id to update.'
  );

export const createBillingOrderSchema = z.object({
  planId: z.enum(CHECKOUT_PLAN_IDS),
});

export const verifyBillingPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1, 'Missing order ID').max(100),
  razorpay_payment_id: z.string().trim().min(1, 'Missing payment ID').max(100),
  razorpay_signature: z.string().trim().min(1, 'Missing payment signature').max(256),
});

export const superAdminBrandAccessSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('grant_comp'),
    durationDays: z.coerce.number().int().min(1).max(3650).optional(),
    planTier: z.enum(ALL_PLAN_TIER_IDS).optional(),
  }),
  z.object({
    action: z.literal('revoke_access'),
  }),
]);
