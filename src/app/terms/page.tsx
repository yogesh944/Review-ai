import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Terms of Use | BizReviews',
  description: 'Terms for self-serve brand workspaces, QR standees, and authentic customer reviews.',
};

const SECTIONS = [
  {
    id: 'authenticity',
    highlight: true,
    title: '1. No Automated Posting & Honest Reviews',
    body: 'BizReviews never submits reviews on a customer’s behalf. Suggested drafts help customers express their experience faster in English, Hindi, or Hinglish, and customers must always review, edit, and choose to post or send feedback themselves.',
  },
  {
    id: undefined,
    highlight: false,
    title: '2. One Store Slot per Brand Account',
    body: 'Standard self-serve brand accounts allow 1 active store QR link and QR Studio configuration per account, subject to your store’s configured monthly AI review draft quota.',
  },
  {
    id: undefined,
    highlight: false,
    title: '3. Responsible Store Links & Assets',
    body: 'Brand owners are responsible for ensuring their configured Google Place ID / Review URL, WhatsApp care number, store name, and logo URL belong to their business and comply with applicable platform policies.',
  },
] as const;

export default function TermsPage() {
  return (
    <LegalPageShell
      badge="Platform Terms"
      title="Terms of Use"
      description="Guidelines for using BizReviews brand dashboards, QR standees, and customer feedback tools."
    >
      <div className="space-y-4">
        {SECTIONS.map((sec) => (
          <section
            key={sec.title}
            id={sec.id}
            className={`scroll-mt-24 rounded-2xl border p-6 ${
              sec.highlight ? 'border-[#EDD600] bg-[#FBF4C4]' : 'border-[#E7E4DA] bg-white'
            }`}
          >
            <h2 className="text-base font-bold text-[#1C1B18]">{sec.title}</h2>
            <p className={`mt-2 text-sm leading-relaxed ${sec.highlight ? 'text-[#1C1B18]' : 'text-[#6B675E]'}`}>
              {sec.body}
            </p>
          </section>
        ))}
      </div>
    </LegalPageShell>
  );
}
