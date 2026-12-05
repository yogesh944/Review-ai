'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, QrCode, ScanLine, Sparkles, Star } from 'lucide-react';

const TABS = [
  { id: 'scan', label: 'Scan', caption: 'A customer scans your branded standee at the counter.' },
  { id: 'rate', label: 'Rate', caption: 'They tap a star rating. No app and no sign-in.' },
  { id: 'draft', label: 'Draft', caption: 'AI suggests wording they can edit, copy and post on Google.' },
  { id: 'care', label: 'Care', caption: 'Low ratings reach your store WhatsApp with issue tags.' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const glass =
  'rounded-2xl border border-white/75 bg-white/65 backdrop-blur-xl shadow-[0_18px_50px_-18px_rgba(133,108,0,0.28)]';

export default function ProductDemo() {
  const [active, setActive] = useState<TabId>('scan');
  const [auto, setAuto] = useState(true);

  // Cycle through the steps until the visitor picks one.
  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setActive((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + 1) % TABS.length].id);
    }, 4500);
    return () => clearInterval(timer);
  }, [auto]);

  const current = TABS.find((t) => t.id === active)!;

  return (
    <div className="w-full max-w-5xl mx-auto">
      <div className="flex justify-center">
        <div className={`${glass} !rounded-full p-1.5 inline-flex gap-1`} role="group" aria-label="Product steps">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={active === t.id}
              onClick={() => {
                setAuto(false);
                setActive(t.id);
              }}
              className={`rounded-full px-4 sm:px-7 py-2 text-sm font-semibold transition-all duration-300 ${
                active === t.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-[#475569] min-h-[2.5rem]">{current.caption}</p>

      {/* Glass browser window */}
      <div className={`${glass} mt-3 p-2 sm:p-3`}>
        <div className="flex items-center gap-1.5 px-2 pb-2 sm:pb-3">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
          <span className="mx-auto rounded-md bg-white/80 px-6 sm:px-16 py-1 text-[11px] text-[#94A3B8]">
            BizReviews · live preview
          </span>
          <span className="text-[10px] font-medium text-[#94A3B8]">Demo data</span>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#FFFEF7] via-white to-[#FFF7C2] h-[500px] sm:h-[520px]">
          <div className="absolute -top-16 -left-10 w-72 h-72 rounded-full bg-[#EDD600]/35 blur-3xl" />
          <div className="absolute -bottom-20 -right-10 w-80 h-80 rounded-full bg-[#FDE68A]/45 blur-3xl" />

          <div className="absolute left-[52%] top-24 w-56 h-56 rounded-full bg-[#EDD600]/30 blur-2xl" />
          <div className="absolute left-[30%] bottom-10 w-48 h-48 rounded-full bg-[#FEF08A]/45 blur-2xl" />

          <div key={active} className="rh-rise relative h-full flex items-center justify-center gap-8 px-4">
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
    <div className="relative shrink-0 w-[250px] h-[460px] rounded-[2.4rem] bg-[#0F172A] p-2 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.5)]">
      <div className="absolute left-1/2 top-3.5 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0F172A]" />
      <div className="h-full w-full overflow-hidden rounded-[1.9rem] bg-[#F8FAFC] pt-10 text-left">{children}</div>
    </div>
  );
}

function SideCard({ icon, title, text, className = '' }: { icon: React.ReactNode; title: string; text: string; className?: string }) {
  return (
    <div className={`${glass} !bg-white/45 hidden md:block w-60 p-4 text-left ${className}`}>
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDD600] text-[#0F172A]">{icon}</span>
      <p className="mt-3 text-sm font-bold text-[#0F172A]">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{text}</p>
    </div>
  );
}

function StoreHeader() {
  return (
    <div className="flex items-center gap-2.5 px-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDD600] text-xs font-bold text-[#0F172A]">
        YS
      </span>
      <div>
        <p className="text-sm font-bold text-[#0F172A]">Your Store Name</p>
        <p className="text-[11px] text-[#64748B]">City</p>
      </div>
    </div>
  );
}

function Stars({ filled }: { filled: number }) {
  return (
    <div className="flex justify-center gap-1.5" role="img" aria-label={`${filled} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`w-7 h-7 ${n <= filled ? 'fill-[#FBBF24] text-[#FBBF24]' : 'text-[#CBD5E1]'}`} />
      ))}
    </div>
  );
}

// Decorative pattern only; it is not a scannable code.
function FakeQr() {
  const finder = (x: number, y: number) => x < 7 && y < 7;
  return (
    <svg viewBox="0 0 25 25" className="w-36 h-36" aria-hidden="true">
      {Array.from({ length: 625 }, (_, i) => {
        const x = i % 25;
        const y = Math.floor(i / 25);
        const corner = finder(x, y) || finder(24 - x, y) || finder(x, 24 - y);
        if (corner || (x * 7 + y * 13 + x * y) % 5 > 1) return null;
        return <rect key={i} x={x} y={y} width="1" height="1" fill="#0F172A" />;
      })}
      {[[0, 0], [18, 0], [0, 18]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1" fill="none" stroke="#0F172A" strokeWidth="1" />
          <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.5" fill="#0F172A" />
        </g>
      ))}
    </svg>
  );
}

function ScanScene() {
  return (
    <>
      <div className="flex flex-col items-center">
        <div className="relative w-60 rounded-3xl bg-white p-6 text-center shadow-[0_30px_60px_-24px_rgba(15,23,42,0.4)]">
          <p className="text-xs font-bold text-[#0F172A]">Your Store Name</p>
          <p className="mt-1 text-lg font-extrabold leading-tight text-[#0F172A]">How did we do?</p>
          <div className="relative mt-4 flex justify-center overflow-hidden rounded-2xl border border-[#E2E8F0] p-3">
            <FakeQr />
            <span className="rh-scan absolute inset-x-3 h-0.5 bg-[#EDD600] shadow-[0_0_14px_3px_rgba(237,214,0,0.75)]" />
          </div>
          <p className="mt-3 text-[11px] text-[#64748B]">Scan to share your experience</p>
        </div>
        <div className="h-4 w-44 rounded-b-2xl bg-gradient-to-b from-[#CBD5E1] to-[#E2E8F0]" />
      </div>
      <SideCard icon={<QrCode className="w-4 h-4" />} title="Your branded standee" text="Design it once, print it, and place it at the counter or on tables." />
    </>
  );
}

function RateScene() {
  return (
    <>
      <Phone>
        <StoreHeader />
        <div className="mt-5 flex justify-center">
          <div className="inline-flex rounded-full bg-[#E2E8F0] p-0.5 text-[11px] font-semibold">
            <span className="rounded-full bg-white px-3 py-1 text-[#0F172A]">EN</span>
            <span className="px-3 py-1 text-[#64748B]">HI</span>
            <span className="px-3 py-1 text-[#64748B]">Hinglish</span>
          </div>
        </div>
        <div className="mx-3 mt-6 rounded-2xl bg-white p-4 text-center shadow-sm">
          <p className="mb-4 text-sm font-bold text-[#0F172A]">How was your experience?</p>
          <Stars filled={5} />
          <p className="mt-3 text-xs font-semibold text-[#854D0E]">Excellent!</p>
        </div>
        <p className="mt-6 px-6 text-center text-[11px] text-[#94A3B8]">No sign-in required</p>
      </Phone>
      <SideCard icon={<ScanLine className="w-4 h-4" />} title="Opens in the browser" text="Customers choose English, Hindi or Hinglish and tap a rating." />
    </>
  );
}

function DraftScene() {
  return (
    <>
      <Phone>
        <StoreHeader />
        <div className="mx-3 mt-5 rounded-2xl bg-white p-4 shadow-sm">
          <Stars filled={5} />
          <p className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold text-[#854D0E]">
            <Sparkles className="w-3.5 h-3.5" /> Suggested draft · editable
          </p>
          <p className="mt-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#334155]">
            Quick service and friendly staff. Everything was clean and easy to find.
            <span className="rh-caret ml-0.5 inline-block h-3 w-px bg-[#0F172A] align-middle" />
          </p>
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] py-2.5 text-xs font-semibold text-white">
            <Copy className="w-3.5 h-3.5" /> Copy &amp; open Google
          </div>
        </div>
      </Phone>
      <SideCard icon={<Check className="w-4 h-4" />} title="Customer stays in control" text="Nothing is posted automatically. They edit and publish it themselves." />
    </>
  );
}

function CareScene() {
  return (
    <>
      <Phone>
        <div className="-mt-10 flex items-center gap-2 bg-[#0F172A] px-4 pb-3 pt-11 text-white">
          <span className="h-8 w-8 rounded-full bg-[#EDD600]" />
          <div>
            <p className="text-sm font-semibold">Store care</p>
            <p className="text-[10px] text-white/70">WhatsApp</p>
          </div>
        </div>
        <div className="h-full space-y-3 bg-[#FFFBEB] p-3 text-xs text-[#0F172A]">
          <div className="ml-6 rounded-xl rounded-tr-sm bg-[#FEF08A] p-3 shadow-sm">
            <p className="font-semibold">Feedback: 2★</p>
            <p className="mt-1 leading-relaxed">Issue: Long wait time. I waited a while at billing.</p>
          </div>
          <div className="mr-6 rounded-xl rounded-tl-sm bg-white border border-[#EFE6B0] p-3 leading-relaxed shadow-sm">
            Sorry about the wait. Thank you for telling us. How can we make this right?
          </div>
        </div>
      </Phone>
      <SideCard icon={<MessageCircle className="w-4 h-4" />} title="Reply while it matters" text="Issue tags and ready templates help your team respond quickly." />
    </>
  );
}
