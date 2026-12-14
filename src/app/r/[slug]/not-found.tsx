import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';

export default function StoreNotFound() {
  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      <header className="sticky top-0 z-40 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.22)] p-8 sm:p-10 text-center">
          <span className="inline-flex rounded-full bg-[#F5DE4B] px-3.5 py-1 text-xs font-mono font-bold text-[#1C1B18]">
            404
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1C1B18]">
            Store not found
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#6B675E]">
            This QR link is not active yet or the store page has moved.
          </p>
          <div className="mt-7">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-6 py-3 text-sm font-semibold text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go home</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
