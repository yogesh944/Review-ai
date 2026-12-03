import Link from 'next/link';

export default function StoreNotFound() {
  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#FAFAFA] text-[#1F2937]">
      <header className="w-full border-b border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base text-[#1F2937]">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#4A6FDC] inline-block" aria-hidden="true" />
          <span>ReviewHelper</span>
        </Link>
      </header>

      <main className="flex-1 flex flex-col lg:grid lg:grid-cols-12">
        <div className="lg:col-span-7 px-5 sm:px-8 lg:px-12 py-14 flex flex-col justify-center bg-[#FFFFFF] lg:border-r lg:border-[#ECEEF2]">
          <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">404</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1F2937]">
            Store not found
          </h1>
          <p className="mt-3 text-base text-[#6B7280] max-w-md">
            This QR link is not active or the store page has moved.
          </p>
          <div className="mt-7">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Go home
            </Link>
          </div>
        </div>
        <div className="hidden lg:block lg:col-span-5 bg-[#EEF2FF]" />
      </main>
    </div>
  );
}
