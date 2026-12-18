import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { GoogleIcon, WhatsAppIcon } from '@/components/BrandIcons';

export interface SiteFooterProps {
  isSignedIn?: boolean;
  isSuperAdmin?: boolean;
  primaryHref?: string;
  primaryLabel?: string;
}

const containerClass = 'w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20';
const headingClass = 'text-xs font-mono uppercase tracking-wider text-[#6B675E]';
const linkClass =
  'inline-flex items-center gap-1 text-sm font-medium text-[#1C1B18] transition-colors hover:text-[#6B675E]';

/**
 * Full-width editorial footer shared across the BizReviews landing and policy pages.
 */
export function SiteFooter({
  isSignedIn = false,
  isSuperAdmin = false,
  primaryHref = '/signup',
  primaryLabel = 'Register your brand free',
}: SiteFooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-[#E7E4DA] bg-[#F4F2EA] text-[#1C1B18]">
      <div className={`${containerClass} py-14 lg:py-16`}>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1fr]">
          {/* Brand overview */}
          <div className="max-w-md space-y-4">
            <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
              <BizReviewsLogo size="sm" />
            </Link>
            <p className="text-sm leading-relaxed text-[#6B675E]">
              Self-serve QR review and feedback desk for local and growing brands. Happy 4–5★ customers get a draft ready for Google, while 1–3★ concerns open private care on WhatsApp.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold text-[#1C1B18]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DA] bg-white px-3 py-1">
                <GoogleIcon className="h-3.5 w-3.5" />
                4–5★ Google Drafts
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DA] bg-white px-3 py-1">
                <WhatsAppIcon className="h-3.5 w-3.5" />
                1–3★ Private WhatsApp
              </span>
              <span className="inline-flex items-center rounded-full border border-[#EDD600] bg-[#FBF4C4] px-3 py-1">
                EN · हिन्दी · Hinglish
              </span>
            </div>
          </div>

          {/* Product */}
          <div className="space-y-4">
            <h2 className={headingClass}>Product</h2>
            <ul className="space-y-2.5">
              <li>
                <Link href="/#demo" className={linkClass}>
                  Live QR Demo
                </Link>
              </li>
              <li>
                <Link href="/#features" className={linkClass}>
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#how" className={linkClass}>
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className={linkClass}>
                  Pricing (Silver · Gold · Platinum)
                </Link>
              </li>
              <li>
                <Link href={primaryHref} className={linkClass}>
                  {primaryLabel}
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#6B675E]" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Brand Desk */}
          <div className="space-y-4">
            <h2 className={headingClass}>Brand Desk</h2>
            <ul className="space-y-2.5">
              {isSignedIn ? (
                <>
                  <li>
                    <Link href="/admin" className={linkClass}>
                      Brand Dashboard
                    </Link>
                  </li>
                  {isSuperAdmin && (
                    <li>
                      <Link href="/super-admin" className={linkClass}>
                        Super Admin Console
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link href="/#demo" className={linkClass}>
                      Preview Standee Flow
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link href="/signup" className={linkClass}>
                      Create Brand Account
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className={linkClass}>
                      Sign in with Google or Email
                    </Link>
                  </li>
                  <li>
                    <Link href="/admin" className={linkClass}>
                      Admin &amp; QR Studio
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Trust & Legal */}
          <div className="space-y-4">
            <h2 className={headingClass}>Trust &amp; Legal</h2>
            <ul className="space-y-2.5">
              <li>
                <Link href="/terms#authenticity" className={linkClass}>
                  No Auto-Posting Policy
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={linkClass}>
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className={linkClass}>
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link href="/#top" className={linkClass}>
                  Back to top
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col gap-3 border-t border-[#DAD6C9] pt-6 text-xs text-[#6B675E] sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} BizReviews. Self-serve QR review platform for local &amp; growing brands.</p>
          <p>Customers always read, edit, and post reviews manually.</p>
        </div>
      </div>
    </footer>
  );
}
