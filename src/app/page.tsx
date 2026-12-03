import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#FAFAFA] text-[#1F2937]">
      {/* Top Bar */}
      <header className="w-full border-b border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base text-[#1F2937]">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#4A6FDC] inline-block" aria-hidden="true" />
          <span>ReviewHelper</span>
        </Link>

        <Link
          href="/admin"
          className="text-sm font-medium text-[#1F2937] hover:text-[#4A6FDC] border border-[#ECEEF2] bg-[#FFFFFF] rounded-lg px-3.5 py-1.5 hover:border-[#4A6FDC] transition-colors"
        >
          Admin
        </Link>
      </header>

      {/* Main Full-Viewport Split */}
      <main className="flex-1 flex flex-col lg:grid lg:grid-cols-12">
        {/* Left: Editorial Copy & Action */}
        <section className="lg:col-span-7 flex flex-col justify-between px-5 sm:px-8 lg:px-12 py-10 sm:py-14 lg:py-16 bg-[#FFFFFF] lg:border-r lg:border-[#ECEEF2]">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">
              QR Review Drafting
            </p>
            <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] text-[#1F2937]">
              Turn a quick store scan into an honest Google review.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#6B7280] leading-relaxed max-w-xl">
              Customers scan your counter QR code, pick a rating in English, Hindi, or Hinglish, adjust a short starting draft, and paste it directly on Google.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                <span>Open Admin Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#ECEEF2] grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            <div>
              <span className="text-xs font-mono text-[#4A6FDC]">01</span>
              <h2 className="mt-1.5 text-sm font-semibold text-[#1F2937]">Tap 1–5 stars</h2>
              <p className="mt-1 text-sm text-[#6B7280] leading-snug">
                Fast mobile page with English, Hindi, and Hinglish options.
              </p>
            </div>
            <div>
              <span className="text-xs font-mono text-[#4A6FDC]">02</span>
              <h2 className="mt-1.5 text-sm font-semibold text-[#1F2937]">Edit the draft</h2>
              <p className="mt-1 text-sm text-[#6B7280] leading-snug">
                Customers keep full control and adjust the text to match their visit.
              </p>
            </div>
            <div>
              <span className="text-xs font-mono text-[#4A6FDC]">03</span>
              <h2 className="mt-1.5 text-sm font-semibold text-[#1F2937]">Post on Google</h2>
              <p className="mt-1 text-sm text-[#6B7280] leading-snug">
                One tap copies the text and opens your official Google review page.
              </p>
            </div>
          </div>
        </section>

        {/* Right: Minimal Tinted Flow Preview */}
        <aside className="flex-1 lg:col-span-5 bg-[#EEF2FF] border-t lg:border-t-0 border-[#ECEEF2] px-5 sm:px-8 lg:px-12 py-10 sm:py-14 lg:py-16 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">
              Customer Screen
            </p>

            <div className="mt-5 bg-[#FFFFFF] border border-[#ECEEF2] rounded-lg divide-y divide-[#ECEEF2]">
              <div className="p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#1F2937]">Your Store Name</p>
                  <p className="text-xs text-[#6B7280]">City</p>
                </div>
                <div className="inline-flex border border-[#ECEEF2] rounded-md overflow-hidden text-xs font-medium">
                  <span className="px-2.5 py-1 bg-[#4A6FDC] text-white">EN</span>
                  <span className="px-2.5 py-1 bg-[#FFFFFF] text-[#6B7280] border-l border-[#ECEEF2]">HI</span>
                  <span className="px-2.5 py-1 bg-[#FFFFFF] text-[#6B7280] border-l border-[#ECEEF2]">Hinglish</span>
                </div>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium text-[#6B7280]">How was your experience?</p>
                <div className="mt-3 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className="w-9 h-9 rounded-md bg-[#FAFAFA] border border-[#ECEEF2] flex items-center justify-center"
                    >
                      <Star className="w-4 h-4 text-[#FBBF24] fill-[#FBBF24]" />
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-5 space-y-3">
                <div className="rounded-md border border-[#ECEEF2] bg-[#FAFAFA] p-3.5 text-sm text-[#1F2937] leading-relaxed">
                  Quick service and friendly staff. Everything was clean and easy to find.
                </div>
                <div className="w-full rounded-md bg-[#4A6FDC] py-2.5 text-center text-xs font-semibold text-white">
                  Copy &amp; open Google
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-[#6B7280] leading-relaxed">
            No sign-in required for customers. No automated posting — every review is written, reviewed, and posted directly by the customer.
          </p>
        </aside>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
        <span>ReviewHelper</span>
        <span>Simple QR review drafting for local stores</span>
      </footer>
    </div>
  );
}
