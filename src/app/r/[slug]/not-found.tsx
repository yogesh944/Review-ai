import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';

const glass =
  'border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)]';

export default function StoreNotFound() {
  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[620px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-28 top-32 h-[320px] w-[320px] rounded-full bg-[#EDD600]/35 blur-[100px]" />
        <div className="absolute -right-28 top-24 h-[320px] w-[320px] rounded-full bg-[#FDE68A]/55 blur-[100px]" />
      </div>

      <header className="sticky top-3 z-40 px-3 sm:px-6">
        <nav className={`${glass} mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full pl-3 sm:pl-3.5 pr-4`}>
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
        </nav>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-lg rounded-[2rem] border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] p-8 sm:p-10 text-center">
          <span className="inline-flex rounded-full bg-[#EDD600] px-3.5 py-1 text-xs font-mono font-bold text-[#0F172A]">
            404
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#0F172A]">
            Store not found
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#64748B]">
            This QR link is not active yet or the store page has moved.
          </p>
          <div className="mt-7">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0F172A]/20 transition-all hover:-translate-y-0.5"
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
