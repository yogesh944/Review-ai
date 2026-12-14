import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy Policy | BizReviews',
  description: 'How BizReviews handles brand accounts, QR analytics, and customer review drafts.',
};

const SECTIONS = [
  {
    title: '1. What customers experience (no sign-in required)',
    body: 'Customers scanning a store QR code at /r/<slug> do not create an account or sign in. Selecting a star rating, optional keywords, or language generates a local or AI-assisted draft in the browser for the customer to read, edit, and copy manually before opening Google or WhatsApp.',
  },
  {
    title: '2. Brand account & store configuration data',
    body: 'When a business signs up via Google OAuth or email/password, BizReviews stores your account email, name, brand category, city, and store configuration (store name, slug, Google Place/Review URL, WhatsApp number, keywords, optional logo URL, and poster accent color) to power your QR desk and analytics.',
  },
  {
    title: '3. QR events & aggregate analytics',
    body: 'BizReviews records aggregate interaction counters (QR scan, draft generated, Google copy, and WhatsApp feedback click along with selected star rating) per store so brand owners can track performance and monthly AI draft quotas in real time.',
  },
  {
    title: '4. Private 1–3★ WhatsApp care',
    body: 'When a customer chooses 1–3★ feedback and taps Send Feedback on WhatsApp, the selected issue summary opens directly in the customer’s WhatsApp app addressed to the store’s configured WhatsApp number. BizReviews does not intercept or store WhatsApp message threads.',
  },
  {
    title: '5. Managing or deleting your store',
    body: 'Store owners can edit their store profile, keywords, Google link, and WhatsApp number, or permanently delete their store and associated event history from the Brand Dashboard at any time.',
  },
] as const;

export default function PrivacyPage() {
  return (
    <LegalPageShell
      badge="Trust & Data Handling"
      title="Privacy Policy"
      description="How BizReviews handles brand accounts, store QR links, and customer feedback flows."
    >
      <div className="space-y-4">
        {SECTIONS.map((sec) => (
          <section key={sec.title} className="rounded-2xl border border-[#E7E4DA] bg-white p-6">
            <h2 className="text-base font-bold text-[#1C1B18]">{sec.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B675E]">{sec.body}</p>
          </section>
        ))}
      </div>
    </LegalPageShell>
  );
}
