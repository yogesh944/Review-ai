import Link from 'next/link';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import BrandCardShell from '@/components/BrandCardShell';
import ReviewHelperClient from '@/components/ReviewHelperClient';
import { checkScanRateLimit, getClientIp } from '@/lib/rate-limit';
import { normalizeAccentColor } from '@/lib/slug';
import { getStoreBySlug, getStoreWithAccessBySlug, logEvent } from '@/lib/stores';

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
  const access = await getStoreWithAccessBySlug(slug);

  if (!access) {
    notFound();
  }

  const { store, qrActive, lockReason, entitlements } = access;

  if (!qrActive) {
    return (
      <BrandCardShell
        badge="QR Paused"
        title={`${store.name} QR link is currently paused`}
        actions={
          <>
            <Link
              href="/billing"
              className="rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Renew Brand Plan
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-5 py-2.5 text-sm font-semibold text-[#1C1B18] transition-colors"
            >
              BizReviews Home
            </Link>
          </>
        }
      >
        <p>
          {lockReason === 'expired'
            ? 'This store’s BizReviews subscription has expired, so customer review drafts and QR links are temporarily locked.'
            : 'This store’s BizReviews subscription is not active yet, so the customer QR page is locked.'}
        </p>
        <p className="mt-2">
          If you manage <strong>{store.name}</strong>, sign in and renew your plan in Billing to reactivate this QR code immediately.
        </p>
      </BrandCardShell>
    );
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
        whatsapp_number: entitlements.whatsappCareEnabled ? (store.whatsapp_number ?? null) : null,
        keywords: Array.isArray(store.keywords) ? store.keywords.slice(0, 5) : [],
        logo_url: entitlements.customQrBrandingEnabled ? store.logo_url : null,
        accent_color: entitlements.customQrBrandingEnabled
          ? normalizeAccentColor(store.accent_color)
          : '#EDD600',
      }}
      allowedLanguages={entitlements.allowedLanguages}
      whatsappCareEnabled={entitlements.whatsappCareEnabled}
    />
  );
}
