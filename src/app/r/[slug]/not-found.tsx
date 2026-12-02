import Link from 'next/link';

export default function StoreNotFound() {
  return (
    <div className="min-h-dvh w-full flex flex-col bg-white text-[#141413]">
      <header className="w-full border-b border-stone-200 px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base">
          <span className="w-3.5 h-3.5 bg-[#FACC15] border border-[#141413] inline-block" aria-hidden="true" />
          <span>ReviewHelper</span>
        </Link>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 px-5 sm:px-8 lg:px-12 py-14 flex flex-col justify-center bg-white lg:border-r lg:border-stone-200">
          <p className="text-xs font-mono uppercase tracking-widest text-stone-500">404</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#141413]">
            Store not found
          </h1>
          <p className="mt-3 text-base text-stone-600 max-w-md">
            This QR link is not active or the store page has moved.
          </p>
          <div className="mt-7">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg bg-[#FACC15] hover:bg-[#FDE047] border border-[#141413] px-5 py-2.5 text-sm font-semibold text-[#141413] transition-colors"
            >
              Go home
            </Link>
          </div>
        </div>
        <div className="hidden lg:block lg:col-span-5 bg-[#FEFCE8]" />
      </main>
    </div>
  );
}
