import Link from 'next/link';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';

export default function BrandCardShell({
  badge,
  title,
  children,
  actions,
}: {
  badge?: string;
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      <header className="sticky top-0 z-40 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <nav className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          {badge && (
            <span className="rounded-full border border-[#E7E4DA] bg-white px-3 py-1 text-xs font-semibold text-[#1C1B18]">
              {badge}
            </span>
          )}
        </nav>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-2xl rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.22)] p-7 sm:p-9">
          <h1 className="text-xl font-bold tracking-tight text-[#1C1B18]">{title}</h1>
          <div className="mt-2.5 text-sm text-[#6B675E] leading-relaxed">{children}</div>
          {actions && <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </main>
    </div>
  );
}
