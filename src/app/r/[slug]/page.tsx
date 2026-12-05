import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import ReviewHelperClient from '@/components/ReviewHelperClient';
import { checkScanRateLimit, getClientIp } from '@/lib/rate-limit';
import { normalizeAccentColor } from '@/lib/slug';
import { getStoreBySlug, logEvent } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStoreBySlug(slug).catch(() => null);
  if (!store) {
    return { title: 'Store not found | BizReviews' };
  }
  return {
    title: `Review ${store.name} | BizReviews`,
    description: `Share your experience with ${store.name}.`,
  };
}

export default async function CustomerReviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await getStoreBySlug(slug);

  if (!store) {
    notFound();
  }

  try {
    const reqHeaders = await headers();
    const clientIp = getClientIp(reqHeaders);
    const scanRate = checkScanRateLimit(`${clientIp}:${store.id}`);
    if (scanRate.allowed) {
      await logEvent(store.id, 'scan', null);
    }
  } catch (error) {
    console.error('Failed to log scan event:', error);
  }

  return (
    <ReviewHelperClient
      store={{
        slug: store.slug,
        name: store.name,
        category: store.category,
        city: store.city,
        google_place_id: store.google_place_id,
        whatsapp_number: store.whatsapp_number ?? null,
        keywords: Array.isArray(store.keywords) ? store.keywords.slice(0, 5) : [],
        logo_url: store.logo_url,
        accent_color: normalizeAccentColor(store.accent_color),
      }}
    />
  );
}
