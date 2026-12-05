import Link from 'next/link';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { ArrowRight, Languages, MessageCircle, QrCode, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import ProductDemo from './r/[slug]/product-demo';

export const dynamic = 'force-dynamic';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap' });

const glass =
  'border border-white/75 bg-white/65 backdrop-blur-xl shadow-[0_18px_50px_-24px_rgba(133,108,0,0.28)]';

const FEATURES = [
  { icon: QrCode, title: 'Branded QR standee', text: 'Design a standee that matches your brand and links to your store page.' },
  { icon: Sparkles, title: 'AI review drafts', text: 'Keyword-tailored suggestions that customers can edit before posting.' },
  { icon: Languages, title: 'Three languages', text: 'English, Hindi and Hinglish, so customers write the way they speak.' },
  { icon: MessageCircle, title: 'WhatsApp care', text: '1–3★ issues reach you privately with tags and instant reply templates.' },
];

const STEPS = [
  { n: '01', title: 'Create your brand desk', text: 'Self-register in seconds with Google or email and set up your store QR.' },
  { n: '02', title: '1–3★ WhatsApp care', text: 'Lower ratings go straight to your store WhatsApp with issue tags.' },
  { n: '03', title: '4–5★ Google reviews', text: 'AI weaves your brand keywords into a draft for one-tap copy to Google.' },
];

const styles = `
html { scroll-behavior: smooth; }
@keyframes rh-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes rh-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
@keyframes rh-scan { 0%,100% { top: 12px; } 50% { top: calc(100% - 14px); } }
@keyframes rh-blink { 50% { opacity: 0; } }
.rh-rise { animation: rh-rise .7s cubic-bezier(.2,.7,.2,1) both; }
.rh-float { animation: rh-float 6s ease-in-out infinite; }
.rh-scan { animation: rh-scan 2.8s ease-in-out infinite; }
.rh-caret { animation: rh-blink 1s step-end infinite; }
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .rh-rise,.rh-float,.rh-scan,.rh-caret { animation: none; }
}
`;

export default async function HomePage() {
  const session = await getAuthenticatedSessionContext().catch(() => null);
  const primaryHref = session ? '/admin' : '/signup';
  const primaryLabel = session ? 'Open Brand Dashboard' : 'Register your brand free';
  const darkButton =
    'inline-flex items-center gap-2 rounded-full bg-[#0F172A] text-white font-semibold shadow-lg shadow-[#0F172A]/20 transition-all hover:-translate-y-0.5 hover:bg-[#1E293B]';

  return (
    <div className={`${font.className} relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A]`}>
      <style dangerouslySetInnerHTML={{ __html: styles }} />

      {/* Soft sunshine yellow background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[1150px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-40 top-[420px] h-[520px] w-[520px] rounded-full bg-[#EDD600]/35 blur-[110px]" />
        <div className="absolute -right-40 top-[300px] h-[520px] w-[520px] rounded-full bg-[#FDE68A]/55 blur-[110px]" />
        <div className="absolute left-1/2 top-20 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-white/70 blur-[90px]" />
        <div className="absolute left-[8%] top-60 h-20 w-20 rounded-2xl bg-white/35" />
        <div className="absolute right-[11%] top-44 h-16 w-16 rounded-2xl bg-white/35" />
        <div className="absolute right-[5%] top-64 h-20 w-20 rounded-2xl bg-white/25" />
      </div>

      {/* Floating navbar */}
      <header className="sticky top-3 z-50 px-3 sm:px-6">
        <nav className={`${glass} mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full pl-3 sm:pl-3.5 pr-2.5`}>
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>

          <div className="hidden items-center gap-8 text-sm font-medium text-[#475569] md:flex">
            <a href="#demo" className="hover:text-[#854D0E]">Live demo</a>
            <a href="#features" className="hover:text-[#854D0E]">Features</a>
            <a href="#how" className="hover:text-[#854D0E]">How it works</a>
          </div>

          <div className="flex items-center gap-1.5">
            {session ? (
              <>
                {session.isSuperAdmin && (
                  <Link href="/super-admin" aria-label="Super Admin" className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] border border-[#EDD600] px-3 py-2 text-sm font-semibold text-[#0F172A]">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Super Admin</span>
                  </Link>
                )}
                <Link href="/admin" className={`${darkButton} px-4 py-2.5 text-sm`}>Dashboard</Link>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-3 sm:px-4 py-2.5 text-sm font-semibold hover:bg-white/80">Sign in</Link>
                <Link href="/signup" className={`${darkButton} px-4 py-2.5 text-sm`}>Get started</Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="relative">
        {/* Hero */}
        <section className="rh-rise mx-auto max-w-4xl px-5 pt-20 sm:pt-28 text-center">
          <p className={`${glass} inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-[#854D0E]`}>
            <Sparkles className="h-3.5 w-3.5 text-[#A16207]" /> QR Review Studio · Multi-Brand Platform
          </p>
          <h1 className="mt-6 text-4xl sm:text-6xl font-bold leading-[1.1] tracking-tight">
            Turn a quick store scan into an honest Google review
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-[#475569]">
            Design your branded QR standee, help 4–5★ customers draft a Google review, and hear about 1–3★ issues privately on WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={primaryHref} className={`${darkButton} px-7 py-3.5 text-sm`}>
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            {!session && (
              <Link href="/login" className={`${glass} rounded-full px-6 py-3.5 text-sm font-semibold hover:bg-white`}>
                Sign in with Google or Email
              </Link>
            )}
          </div>
        </section>

        {/* Product demo with floating glass cards */}
        <section id="demo" className="relative mx-auto mt-14 max-w-6xl scroll-mt-24 px-3 sm:px-6">
          <ProductDemo />
          <div aria-hidden="true" className={`${glass} rh-float absolute left-0 top-52 z-10 hidden rounded-2xl p-4 xl:block`}>
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="h-4 w-4 fill-[#FBBF24] text-[#FBBF24]" />)}
            </div>
            <p className="mt-2 text-xs font-bold">Draft ready to edit</p>
            <p className="text-[11px] text-[#64748B]">Example notification</p>
          </div>
          <div aria-hidden="true" className={`${glass} rh-float absolute bottom-16 right-0 z-10 hidden items-center gap-3 rounded-2xl p-4 xl:flex`} style={{ animationDelay: '-3s' }}>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDD600] text-[#0F172A]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold">New private feedback</p>
              <p className="text-[11px] text-[#64748B]">Example notification</p>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-5xl scroll-mt-24 px-5 pt-28">
          <h2 className="text-center text-3xl sm:text-4xl font-bold tracking-tight">Everything your counter needs</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="relative overflow-hidden rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#EDD600]/20">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDD600] text-[#0F172A]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-5xl scroll-mt-24 px-5 pt-28">
          <h2 className="text-center text-3xl sm:text-4xl font-bold tracking-tight">Set up in three steps</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-3xl border border-[#EFE6B0] bg-white p-7">
                <span className="text-sm font-bold text-[#A16207]">{s.n}</span>
                <h3 className="mt-3 text-base font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-5xl px-5 py-28">
          <div className="rounded-[2rem] bg-gradient-to-br from-[#FFF066] via-[#FEF9C3] to-[#FDE68A] px-6 py-16 text-center">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Put your first QR on the counter</h2>
            <Link href={primaryHref} className={`${darkButton} mt-8 px-7 py-3.5 text-sm`}>
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed text-[#475569]">
              No sign-in required for customers. No automated posting: customers review, edit and post every review themselves.
            </p>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE6B0] bg-white px-5 sm:px-12 py-4 text-xs text-[#64748B]">
        <BizReviewsLogo size="sm" />
        <span>Self-serve QR review platform for local &amp; growing brands</span>
      </footer>
    </div>
  );
}