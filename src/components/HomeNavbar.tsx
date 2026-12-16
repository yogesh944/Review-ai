'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Menu, ShieldCheck, X } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';

const NAV_LINKS = [
  { href: '/#demo', label: 'Live demo' },
  { href: '/#features', label: 'Features' },
  { href: '/#how', label: 'How it works' },
  { href: '/#pricing', label: 'Pricing' },
] as const;

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1B18] font-semibold text-white transition-colors hover:bg-[#35332D]';
const ghostClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#DAD6C9] bg-white font-semibold text-[#1C1B18] transition-colors hover:bg-[#F3F1E8]';
const pageContainer = 'w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20';

/**
 * Sticky full-width navigation bar with desktop links and a mobile hamburger drawer.
 */
export function HomeNavbar({
  isSignedIn = false,
  isSuperAdmin = false,
  ctaLabel = 'Get started',
}: {
  isSignedIn?: boolean;
  isSuperAdmin?: boolean;
  ctaLabel?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
      <nav className={`${pageContainer} flex h-16 items-center justify-between gap-3`}>
        <Link
          href="/"
          aria-label="BizReviews home"
          className="inline-flex items-center"
          onClick={() => setMenuOpen(false)}
        >
          <BizReviewsLogo size="md" />
        </Link>

        {/* Desktop navigation links */}
        <div className="hidden items-center gap-8 text-sm font-medium text-[#6B675E] md:flex">
          {NAV_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-[#1C1B18]">
              {item.label}
            </Link>
          ))}
        </div>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 md:flex">
          {isSignedIn ? (
            <>
              {isSuperAdmin && (
                <Link
                  href="/super-admin"
                  aria-label="Super Admin"
                  className={`${ghostClass} px-3 py-2 text-sm`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Super Admin</span>
                </Link>
              )}
              <Link href="/admin" className={`${buttonClass} px-4 py-2 text-sm`}>
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1C1B18] transition-colors hover:bg-[#F0EEE5]"
              >
                Sign in
              </Link>
              <Link href="/signup" className={`${buttonClass} px-4 py-2 text-sm`}>
                {ctaLabel}
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DAD6C9] bg-white text-[#1C1B18] transition-colors hover:bg-[#F3F1E8] md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile hamburger dropdown panel */}
      {menuOpen && (
        <div
          id="mobile-primary-nav"
          className="border-t border-[#E7E4DA] bg-[#FBFAF6] px-4 py-4 shadow-lg md:hidden"
        >
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#1C1B18] transition-colors hover:bg-[#F4F2EA]"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#E7E4DA] pt-4">
            {isSignedIn ? (
              <>
                {isSuperAdmin && (
                  <Link
                    href="/super-admin"
                    onClick={() => setMenuOpen(false)}
                    className={`${ghostClass} w-full px-4 py-2.5 text-sm`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Super Admin</span>
                  </Link>
                )}
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className={`${buttonClass} w-full px-4 py-2.5 text-sm`}
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className={`${ghostClass} w-full px-4 py-2.5 text-sm`}
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMenuOpen(false)}
                  className={`${buttonClass} w-full px-4 py-2.5 text-sm`}
                >
                  {ctaLabel} · ₹699+
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
