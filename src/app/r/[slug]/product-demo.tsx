'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, QrCode, ScanLine, Sparkles } from 'lucide-react';
import { GoogleIcon, GoogleStars, QrCodeArt, WhatsAppIcon } from '@/components/BrandIcons';

const TABS = [
  { id: 'scan', label: 'Scan', caption: 'A customer scans your branded standee at the counter.' },
  { id: 'rate', label: 'Rate', caption: 'They tap a star rating. No app and no sign-in.' },
  { id: 'draft', label: 'Draft', caption: 'AI suggests wording they can edit, copy and post on Google.' },
  { id: 'care', label: 'Care', caption: 'Low ratings reach your store WhatsApp with issue tags.' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const cardShadow = 'shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.28)]';

export default function ProductDemo({ fullWidth = false }: { fullWidth?: boolean }) {
  const [active, setActive] = useState<TabId>('scan');
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setActive((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + 1) % TABS.length].id);
    }, 4500);
    return () => clearInterval(timer);
  }, [auto]);

  const current = TABS.find((t) => t.id === active)!;

  return (
    <div className={fullWidth ? 'w-full' : 'w-full max-w-5xl mx-auto'}>
      <div className="flex justify-center">
        <div
          className="inline-flex gap-1 rounded-full border border-[#E7E4DA] bg-white p-1.5 shadow-xs"
          role="group"
          aria-label="Product steps"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={active === t.id}
              onClick={() => {
                setAuto(false);
                setActive(t.id);
              }}
              className={`rounded-full px-4 sm:px-7 py-2 text-sm font-semibold transition-all duration-200 ${
                active === t.id
                  ? 'bg-[#1C1B18] text-white shadow-xs'
                  : 'text-[#6B675E] hover:text-[#1C1B18]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-[#6B675E] min-h-[2.25rem]">{current.caption}</p>

      {/* Clean editorial browser frame */}
      <div className={`mt-3 rounded-2xl border border-[#E7E4DA] bg-white p-2 sm:p-3 ${cardShadow}`}>
        <div className="flex items-center gap-1.5 px-2 pb-2 sm:pb-3">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
          <span className="mx-auto rounded-md border border-[#E7E4DA] bg-[#FBFAF6] px-6 sm:px-16 py-1 text-[11px] text-[#6B675E]">
            BizReviews · live preview
          </span>
          <span className="text-[10px] font-medium text-[#8A867B]">Demo data</span>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] h-[500px] sm:h-[520px]">
          <div
            key={active}
            className={`rh-rise relative h-full flex items-center justify-center ${
              fullWidth ? 'gap-8 lg:gap-16 xl:gap-24 px-4 sm:px-8' : 'gap-8 px-4'
            }`}
          >
            {active === 'scan' && <ScanScene />}
            {active === 'rate' && <RateScene />}
            {active === 'draft' && <DraftScene />}
            {active === 'care' && <CareScene />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative shrink-0 w-[250px] h-[460px] rounded-[2.4rem] bg-[#1C1B18] p-2 shadow-[0_30px_60px_-20px_rgba(28,27,24,0.45)]">
      <div className="absolute left-1/2 top-3.5 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#1C1B18]" />
      <div className="h-full w-full overflow-hidden rounded-[1.9rem] bg-[#FBFAF6] pt-10 text-left">{children}</div>
    </div>
  );
}

function SideCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className={`hidden md:block w-64 rounded-2xl border border-[#E7E4DA] bg-white p-5 text-left ${cardShadow}`}>
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7E4DA] bg-[#F5DE4B] text-[#1C1B18]">
        {icon}
      </span>
      <p className="mt-3 text-sm font-bold text-[#1C1B18]">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#6B675E]">{text}</p>
    </div>
  );
}

function StoreHeader() {
  return (
    <div className="flex items-center gap-2.5 px-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5DE4B] text-xs font-extrabold text-[#1C1B18]">
        SS
      </span>
      <div>
        <p className="text-sm font-bold text-[#1C1B18]">Sharma Sweets</p>
        <p className="text-[11px] text-[#6B675E]">Nagpur</p>
      </div>
    </div>
  );
}

function ScanScene() {
  return (
    <>
      <div className="flex flex-col items-center">
        <div className={`relative w-60 overflow-hidden rounded-2xl border border-[#E7E4DA] bg-white text-center ${cardShadow}`}>
          <div className="flex items-center justify-between bg-[#1C1B18] px-4 py-2 text-white">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em]">Sharma Sweets</span>
            <GoogleStars rating={5} className="h-2.5 w-2.5" />
          </div>
          <div className="p-5">
            <p className="text-base font-extrabold leading-tight text-[#1C1B18]">Loved your visit? Scan &amp; tell us.</p>
            <div className="relative mt-4 flex justify-center overflow-hidden rounded-xl border border-[#E7E4DA] bg-white p-2.5">
              <QrCodeArt className="h-auto w-32" />
              <span className="rh-scan absolute inset-x-3 h-0.5 bg-[#F5DE4B] shadow-[0_0_12px_2px_rgba(245,222,75,0.75)]" />
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-[11px] font-semibold text-[#6B675E]">
              <GoogleIcon className="h-3.5 w-3.5" /> <span>Google</span>
              <span className="text-[#DAD6C9]">·</span>
              <WhatsAppIcon className="h-3.5 w-3.5" /> <span>WhatsApp</span>
            </div>
          </div>
        </div>
        <div className="h-3 w-44 rounded-b-xl bg-[#D9D5C7]" />
      </div>
      <SideCard
        icon={<QrCode className="w-4 h-4" />}
        title="Your branded standee"
        text="Design it once, print it, and place it at the counter or on tables."
      />
    </>
  );
}

function RateScene() {
  return (
    <>
      <Phone>
        <StoreHeader />
        <div className="mt-5 flex justify-center">
          <div className="inline-flex rounded-full border border-[#E7E4DA] bg-[#F4F2EA] p-0.5 text-[11px] font-semibold">
            <span className="rounded-full bg-white px-3 py-1 text-[#1C1B18] shadow-xs">EN</span>
            <span className="px-3 py-1 text-[#6B675E]">HI</span>
            <span className="px-3 py-1 text-[#6B675E]">Hinglish</span>
          </div>
        </div>
        <div className="mx-3 mt-6 rounded-2xl border border-[#E7E4DA] bg-white p-4 text-center shadow-xs">
          <p className="mb-4 text-sm font-bold text-[#1C1B18]">How was your experience?</p>
          <div className="flex justify-center">
            <GoogleStars rating={5} className="h-6 w-6" />
          </div>
          <p className="mt-3 text-xs font-semibold text-[#1C1B18]">5/5 · Excellent!</p>
        </div>
        <p className="mt-6 px-6 text-center text-[11px] text-[#6B675E]">No sign-in required</p>
      </Phone>
      <SideCard
        icon={<ScanLine className="w-4 h-4" />}
        title="Opens in the browser"
        text="Customers choose English, Hindi or Hinglish and tap a rating."
      />
    </>
  );
}

function DraftScene() {
  return (
    <>
      <Phone>
        <StoreHeader />
        <div className="mx-3 mt-5 rounded-2xl border border-[#E7E4DA] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <GoogleStars rating={5} className="h-4 w-4" />
            <GoogleIcon className="h-4 w-4" />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#6B675E]">
            <Sparkles className="w-3.5 h-3.5 text-[#1C1B18]" /> Suggested draft · editable
          </p>
          <p className="mt-2 rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] p-3 text-xs leading-relaxed text-[#35332D]">
            Mithai ekdum fresh thi aur staff bhi bahut helpful tha. Kaju katli must try!
            <span className="rh-caret ml-0.5 inline-block h-3 w-px bg-[#1A73E8] align-middle" />
          </p>
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#1C1B18] py-2.5 text-xs font-semibold text-white">
            <Copy className="w-3.5 h-3.5" /> Copy &amp; open Google
          </div>
        </div>
      </Phone>
      <SideCard
        icon={<Check className="w-4 h-4" />}
        title="Customer stays in control"
        text="Nothing is posted automatically. They edit and publish it themselves."
      />
    </>
  );
}

function CareScene() {
  return (
    <>
      <Phone>
        <div className="-mt-10 flex items-center gap-2.5 bg-[#008069] px-4 pb-3 pt-11 text-white">
          <WhatsAppIcon className="h-6 w-6 shrink-0" />
          <div>
            <p className="text-sm font-semibold leading-tight">Store care</p>
            <p className="text-[10px] text-white/75">WhatsApp</p>
          </div>
        </div>
        <div className="h-full space-y-3 bg-[#EFEAE2] p-3 text-xs text-[#1C1B18]">
          <div className="mr-4 rounded-xl rounded-tl-sm bg-white p-3 shadow-xs">
            <p className="font-semibold text-[#008069]">Riya · 2★</p>
            <p className="mt-1 leading-relaxed">Issue: Long wait time. Billing counter pe bahut wait karna pada.</p>
          </div>
          <div className="ml-4 rounded-xl rounded-tr-sm bg-[#D9FDD3] p-3 leading-relaxed shadow-xs">
            Sorry about the wait, Riya. Your next order is on us.
          </div>
        </div>
      </Phone>
      <SideCard
        icon={<MessageCircle className="w-4 h-4" />}
        title="Reply while it matters"
        text="Issue tags and ready templates help your team respond quickly."
      />
    </>
  );
}
