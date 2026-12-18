import Link from 'next/link';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { ArrowRight, Languages, PenLine, QrCode, Check } from 'lucide-react';
import { GoogleIcon, GoogleReviewCard, QrStandee, WhatsAppChatCard, WhatsAppIcon } from '@/components/BrandIcons';
import { HomeNavbar } from '@/components/HomeNavbar';
import { LandingIntroPreloader } from '@/components/LandingIntroPreloader';
import { SiteFooter } from '@/components/SiteFooter';
import { BILLING_PLANS } from '@/lib/billing';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import ProductDemo from './r/[slug]/product-demo';

export const dynamic = 'force-dynamic';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap' });

const FEATURES = [
  { icon: QrCode, title: 'Branded QR standee', text: 'A counter standee in your colours that opens your store page when scanned.' },
  { icon: PenLine, title: 'Review drafts, written for you', text: 'Suggestions that use your keywords. Customers edit them before posting.' },
  { icon: Languages, title: 'English, Hindi, Hinglish', text: 'Customers write the way they actually speak.' },
  { icon: 'whatsapp', title: 'Private WhatsApp care', text: '1–3★ feedback reaches you directly, with issue tags and ready reply templates.' },
] as const;

const STEPS = [
  { n: '1', title: 'Create your brand desk', text: 'Sign up with Google or email and set up your store QR in a couple of minutes.' },
  { n: '2', title: 'Low ratings go to WhatsApp', text: '1–3★ customers message your store privately, with the issue already tagged.' },
  { n: '3', title: 'Happy ratings go to Google', text: '4–5★ customers get a draft with your keywords, ready to copy and post.' },
] as const;

const button =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1B18] font-semibold text-white transition-colors hover:bg-[#35332D]';
const ghost =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#DAD6C9] bg-white font-semibold text-[#1C1B18] transition-colors hover:bg-[#F3F1E8]';
const pageContainer = 'w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20';

export default async function HomePage() {
  const session = await getAuthenticatedSessionContext().catch(() => null);
  const primaryHref = session ? '/admin' : '/signup';
  const primaryLabel = session ? 'Open Brand Dashboard' : 'Get started · from ₹699';

  return (
    <div id="top" className={`${font.className} min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased`}>
      <LandingIntroPreloader />
      <HomeNavbar
        isSignedIn={Boolean(session)}
        isSuperAdmin={Boolean(session?.isSuperAdmin)}
      />

      <main className="w-full">
        {/* Hero */}
        <section className={`${pageContainer} grid items-center gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 xl:gap-16`}>
          <div>
            <p className="inline-flex items-center gap-2.5 rounded-full border border-[#E7E4DA] bg-white py-1.5 pl-2.5 pr-4 text-xs font-semibold text-[#6B675E]">
              <span className="flex -space-x-1.5">
                <GoogleIcon className="h-5 w-5 rounded-full bg-white p-0.5 ring-2 ring-white" />
                <WhatsAppIcon className="h-5 w-5 rounded-full ring-2 ring-white" />
              </span>
              Google reviews and WhatsApp feedback, from one QR
            </p>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem] xl:text-[3.85rem]">
              Turn a quick store scan into an{' '}
              <span className="bg-[linear-gradient(transparent_62%,#F5DE4B_62%)]">honest Google review</span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#6B675E] sm:text-lg">
              Put a branded QR on your counter. Happy customers get a review draft to post on Google. Unhappy ones
              message you privately on WhatsApp, before it becomes a public 1★.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={primaryHref} className={`${button} px-6 py-3.5 text-sm`}>
                {primaryLabel} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#pricing" className={`${ghost} px-6 py-3.5 text-sm`}>
                See plans · ₹699 – ₹9,999
              </a>
              {!session && (
                <Link href="/login" className={`${ghost} px-6 py-3.5 text-sm`}>
                  <GoogleIcon className="h-4 w-4" /> Sign in with Google
                </Link>
              )}
            </div>

            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#6B675E]">
              {['Starts at ₹699 for 1 month', 'Customers don’t need an app', 'You review nothing for them'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#1E8E4E]" strokeWidth={2.5} /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Hero visual: standee + the two outcomes */}
          <div aria-hidden="true" className="relative h-[580px] sm:h-[610px] w-full max-w-[38rem] justify-self-center lg:max-w-none">
            <QrStandee className="absolute left-0 top-6 w-[14rem] sm:w-[15.5rem] xl:w-[17rem] -rotate-3" />
            <GoogleReviewCard className="absolute right-0 top-0 hidden w-[15rem] sm:block sm:w-[16rem] xl:w-[18rem] rotate-[1.5deg]" />
            <WhatsAppChatCard className="absolute bottom-0 right-0 w-[17.5rem] sm:w-[19rem] xl:w-[21.5rem] -rotate-1" />
          </div>
        </section>

        {/* Live demo */}
        <section id="demo" className="w-full scroll-mt-20 border-y border-[#E7E4DA] bg-[#F4F2EA]">
          <div className={`${pageContainer} py-20`}>
            <h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">See what your customers see</h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-[#6B675E]">Try the scan flow below. Nothing is posted anywhere.</p>
            <div className="mt-10 w-full">
              <ProductDemo fullWidth />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className={`${pageContainer} scroll-mt-20 py-24`}>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Everything your counter needs</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex flex-col gap-4 rounded-2xl border border-[#E7E4DA] bg-white p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E4DA] bg-[#FBFAF6]">
                  {Icon === 'whatsapp' ? <WhatsAppIcon className="h-6 w-6" /> : <Icon className="h-5 w-5" strokeWidth={1.75} />}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#6B675E]">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="w-full scroll-mt-20 border-t border-[#E7E4DA] bg-white">
          <div className={`${pageContainer} py-24`}>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Set up in three steps</h2>
            <ol className="mt-12 grid gap-8 md:grid-cols-3 lg:gap-12">
              {STEPS.map((s) => (
                <li key={s.n} className="rounded-2xl border border-[#E7E4DA] bg-[#FBFAF6]/60 p-7">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5DE4B] text-sm font-extrabold">{s.n}</span>
                  <h3 className="mt-4 flex items-center gap-2 text-lg font-bold">
                    {s.n === '2' && <WhatsAppIcon className="h-5 w-5" />}
                    {s.n === '3' && <GoogleIcon className="h-5 w-5" />}
                    {s.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#6B675E]">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing Tiers */}
        <section id="pricing" className="w-full scroll-mt-20 border-t border-[#E7E4DA] bg-[#F4F2EA]">
          <div className={`${pageContainer} py-24`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <span className="inline-flex items-center rounded-full border border-[#EDD600] bg-[#FBF4C4] px-3 py-1 text-xs font-semibold text-[#1C1B18]">
                  1-Month, Half-Yearly &amp; Yearly Plans
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Simple, transparent pricing
                </h2>
                <p className="mt-3 text-base text-[#6B675E]">
                  Pick a validity plan to unlock your Brand Admin Dashboard and live counter QR code. Renew anytime before expiry to keep your QR active without interruption.
                </p>
              </div>
              <p className="text-xs font-mono text-[#6B675E]">
                Secured by Razorpay · UPI · Cards · Netbanking
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {BILLING_PLANS.map((plan) => {
                const isBest = plan.id === 'annual_1y';
                const formattedPrice = plan.priceInr.toLocaleString('en-IN');
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-2xl border p-7 ${
                      isBest
                        ? 'border-[#EDD600] bg-white ring-2 ring-[#F5DE4B] shadow-[0_18px_40px_-24px_rgba(28,27,24,0.18)]'
                        : 'border-[#E7E4DA] bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold text-[#1C1B18]">{plan.name}</h3>
                        {plan.badge && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isBest
                                ? 'bg-[#F5DE4B] text-[#1C1B18]'
                                : 'bg-[#F4F2EA] text-[#6B675E]'
                            }`}
                          >
                            {plan.badge}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-baseline gap-2">
                        <span className="text-4xl font-extrabold tracking-tight text-[#1C1B18]">
                          ₹{formattedPrice}
                        </span>
                        <span className="text-xs font-mono text-[#6B675E]">
                          / {plan.durationLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-mono text-[#6B675E]">
                        {plan.durationLabel} · All-inclusive access
                      </p>

                      <p className="mt-4 text-sm leading-relaxed text-[#6B675E]">{plan.description}</p>

                      <ul className="mt-6 space-y-2.5 text-sm text-[#1C1B18]">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="h-4 w-4 text-[#1E8E4E] shrink-0 mt-0.5" strokeWidth={2.5} />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href={session ? '/billing' : '/signup'}
                      className={`mt-8 w-full ${
                        isBest
                          ? button
                          : 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#F5DE4B] font-semibold text-[#1C1B18] transition-colors hover:bg-[#EDD600]'
                      } py-3 text-sm`}
                    >
                      {session
                        ? `Choose ${plan.name} · ₹${formattedPrice}`
                        : `Get ${plan.name} · ₹${formattedPrice}`}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Closing call to action */}
        <section className={`${pageContainer} py-24`}>
          <div className="flex w-full flex-col items-start justify-between gap-8 rounded-2xl bg-[#1C1B18] px-8 py-12 text-white md:flex-row md:items-center md:px-14">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-tight">Put your first QR on the counter</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#B9B5A8]">
                No sign-in for customers. Nothing is posted automatically: every review is read, edited and posted by the customer.
              </p>
            </div>
            <Link href={primaryHref} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#F5DE4B] px-6 py-3.5 text-sm font-bold text-[#1C1B18] transition-colors hover:bg-[#EDD600]">
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter
        isSignedIn={Boolean(session)}
        isSuperAdmin={Boolean(session?.isSuperAdmin)}
        primaryHref={primaryHref}
        primaryLabel={primaryLabel}
      />
    </div>
  );
}