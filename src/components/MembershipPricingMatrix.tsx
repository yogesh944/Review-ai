'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Lock } from 'lucide-react';
import { MEMBERSHIP_TIERS, getBillingPlan } from '@/lib/billing';
import type { BillingInterval, MembershipId, PlanTier } from '@/lib/types';

interface MembershipPricingMatrixProps {
  mode: 'landing' | 'checkout';
  isSignedIn?: boolean;
  hasActiveAccess?: boolean;
  currentPlanTier?: PlanTier | null;
  initialSelectedPlanId?: PlanTier | null;
  loadingPlanId?: PlanTier | null;
  disabled?: boolean;
  onSelectCheckoutPlan?: (planId: PlanTier) => void;
}

const DEFAULT_INTERVALS: Record<MembershipId, BillingInterval> = {
  silver: '1y',
  gold: '1y',
  platinum: '1y',
};

const DISPLAY_LABELS: Record<BillingInterval, string> = {
  '1m': '1 Month',
  '6m': 'Half Yearly (6M)',
  '1y': '1 Year',
  '2y': '2 Years',
};

export function MembershipPricingMatrix({
  mode,
  isSignedIn = false,
  hasActiveAccess = false,
  currentPlanTier = null,
  initialSelectedPlanId = null,
  loadingPlanId = null,
  disabled = false,
  onSelectCheckoutPlan,
}: MembershipPricingMatrixProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<MembershipId | null>(null);
  const [cardIntervals, setCardIntervals] = useState<Record<MembershipId, BillingInterval>>(() => {
    const initialPlan = getBillingPlan(initialSelectedPlanId);
    if (initialPlan) {
      return { ...DEFAULT_INTERVALS, [initialPlan.membershipId]: initialPlan.interval };
    }
    return { ...DEFAULT_INTERVALS };
  });

  useEffect(() => {
    const plan = getBillingPlan(initialSelectedPlanId);
    if (plan) {
      setCardIntervals((prev) => ({
        ...prev,
        [plan.membershipId]: plan.interval,
      }));
    }
  }, [initialSelectedPlanId]);

  useEffect(() => {
    if (!openDropdownId) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenDropdownId(null);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdownId]);

  function handleSelectInterval(membershipId: MembershipId, nextInterval: BillingInterval) {
    setCardIntervals((prev) => ({
      ...prev,
      [membershipId]: nextInterval,
    }));
    setOpenDropdownId(null);
  }

  const currentPlanMeta = getBillingPlan(currentPlanTier);

  return (
    <div ref={containerRef} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {MEMBERSHIP_TIERS.map((tier) => {
          const activeInterval = cardIntervals[tier.id] ?? tier.recommendedInterval;
          const selectedPlan =
            tier.plans.find((p) => p.interval === activeInterval) ??
            tier.plans.find((p) => p.recommended) ??
            tier.plans[0];

          const isGold = tier.isPopular;
          const isOpen = openDropdownId === tier.id;
          const isBuying = loadingPlanId === selectedPlan.id;
          const isCurrentTier = currentPlanMeta?.membershipId === tier.id && hasActiveAccess;

          return (
            <div
              key={tier.id}
              className={`relative flex flex-col justify-between rounded-2xl border bg-white p-6 sm:p-7 transition-shadow ${
                isOpen ? 'z-30' : 'z-10'
              } ${
                isGold
                  ? 'border-[#1C1B18] shadow-[0_18px_40px_-24px_rgba(28,27,24,0.22)]'
                  : 'border-[#E7E4DA]'
              }`}
            >
              <div>
                {/* Minimal Membership Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold tracking-tight text-[#1C1B18]">
                      {tier.name}
                    </h3>
                    {isCurrentTier && (
                      <span className="rounded-full bg-[#1E8E4E]/10 border border-[#1E8E4E]/30 px-2 py-0.5 text-[10px] font-bold text-[#1E8E4E]">
                        Active
                      </span>
                    )}
                  </div>
                  {isGold && (
                    <span className="rounded-full bg-[#F5DE4B] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1B18]">
                      Popular
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-sm text-[#6B675E] leading-relaxed">{tier.tagline}</p>

                {/* Animated Price Block (updates smoothly when dropdown selection changes) */}
                <div key={selectedPlan.id} className="pricing-swap mt-5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight tabular-nums text-[#1C1B18]">
                      ₹{selectedPlan.effectiveMonthlyInr.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs font-medium text-[#6B675E]">/mo</span>
                    {selectedPlan.savingsPct > 0 && (
                      <>
                        <span className="text-xs tabular-nums text-[#9B968B] line-through">
                          ₹{tier.baseMonthlyInr.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-bold text-[#1E8E4E]">
                          Save {selectedPlan.savingsPct}%
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#6B675E] tabular-nums">
                    ₹{selectedPlan.priceInr.toLocaleString('en-IN')} billed upfront ·{' '}
                    {DISPLAY_LABELS[selectedPlan.interval]} ({selectedPlan.durationDays} days)
                  </p>
                </div>

                {/* Animated Billing Cycle Dropdown */}
                <div className="relative mt-5">
                  <label className="block text-[11px] font-medium text-[#6B675E] mb-1.5">
                    Billing period
                  </label>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    onClick={() => setOpenDropdownId(isOpen ? null : tier.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      isOpen
                        ? 'border-[#1C1B18] bg-white ring-2 ring-[#F5DE4B]/50'
                        : 'border-[#DAD6C9] bg-[#FBFAF6] hover:border-[#1C1B18]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-[#1C1B18] truncate">
                        {DISPLAY_LABELS[selectedPlan.interval]}
                      </span>
                      {selectedPlan.recommended && (
                        <span className="rounded-md bg-[#F5DE4B] px-1.5 py-0.5 text-[10px] font-bold text-[#1C1B18] shrink-0">
                          Recommended
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono font-semibold text-[#1C1B18] tabular-nums">
                        ₹{selectedPlan.priceInr.toLocaleString('en-IN')}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#6B675E] transition-transform duration-200 ease-out ${
                          isOpen ? 'rotate-180 text-[#1C1B18]' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {/* Animated Dropdown Menu */}
                  <div
                    role="listbox"
                    aria-label={`${tier.name} billing period options`}
                    className={`absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-xl border border-[#DAD6C9] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(28,27,24,0.22)] origin-top transition-all duration-200 ease-out ${
                      isOpen
                        ? 'opacity-100 translate-y-0 scale-100 visible pointer-events-auto'
                        : 'opacity-0 -translate-y-1.5 scale-[0.98] invisible pointer-events-none'
                    }`}
                  >
                    {tier.plans.map((option) => {
                      const isSelected = option.id === selectedPlan.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectInterval(tier.id, option.interval)}
                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                            isSelected
                              ? 'bg-[#FBF4C4] text-[#1C1B18]'
                              : 'text-[#1C1B18] hover:bg-[#F4F2EA]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-3.5 shrink-0 flex items-center justify-center">
                              {isSelected && <Check className="h-3.5 w-3.5 text-[#1C1B18]" strokeWidth={2.5} />}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-sm font-semibold">
                                  {DISPLAY_LABELS[option.interval]}
                                </span>
                                {option.recommended && (
                                  <span className="rounded bg-[#F5DE4B] px-1.5 py-0.5 text-[10px] font-bold text-[#1C1B18]">
                                    Recommended
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#6B675E] tabular-nums">
                                ₹{option.effectiveMonthlyInr.toLocaleString('en-IN')}/mo
                                {option.savingsPct > 0 ? ` · Save ${option.savingsPct}%` : ''}
                              </div>
                            </div>
                          </div>

                          <span className="text-xs sm:text-sm font-mono font-bold tabular-nums text-[#1C1B18] shrink-0">
                            ₹{option.priceInr.toLocaleString('en-IN')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary CTA */}
                <div className="mt-5">
                  {mode === 'landing' ? (
                    <Link
                      href={
                        isSignedIn
                          ? `/billing?plan=${selectedPlan.id}`
                          : `/signup?plan=${selectedPlan.id}`
                      }
                      className={`w-full inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                        isGold
                          ? 'bg-[#1C1B18] hover:bg-[#35332D] text-white'
                          : 'bg-[#F5DE4B] hover:bg-[#EDD600] text-[#1C1B18]'
                      }`}
                    >
                      {isSignedIn
                        ? `Choose ${tier.name} · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`
                        : `Get ${tier.name} · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={disabled || loadingPlanId !== null}
                      onClick={() => onSelectCheckoutPlan?.(selectedPlan.id)}
                      className={`w-full inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50 ${
                        isGold
                          ? 'bg-[#1C1B18] hover:bg-[#35332D] text-white'
                          : 'bg-[#F5DE4B] hover:bg-[#EDD600] text-[#1C1B18]'
                      }`}
                    >
                      {isBuying
                        ? 'Opening Razorpay...'
                        : hasActiveAccess
                          ? `Extend with ${tier.name} · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`
                          : `Pay ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`}
                    </button>
                  )}
                </div>

                {/* Clean Feature Unlocks List */}
                <div className="mt-6 border-t border-[#E7E4DA] pt-5">
                  <ul className="space-y-2.5 text-sm">
                    {tier.features.map((feat) => (
                      <li
                        key={feat.label}
                        className={`flex items-start gap-2.5 ${
                          feat.unlocked ? 'text-[#1C1B18]' : 'text-[#9B968B]'
                        }`}
                      >
                        {feat.unlocked ? (
                          <Check className="h-4 w-4 text-[#1E8E4E] shrink-0 mt-0.5" strokeWidth={2.5} />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-[#B8B3A7] shrink-0 mt-0.5" />
                        )}
                        <span className="leading-snug">
                          {feat.label}
                          {!feat.unlocked && feat.requiresTier && (
                            <span className="ml-1.5 text-xs text-[#9B968B]">
                              ({feat.requiresTier}+)
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-center text-xs text-[#6B675E]">
        All prices in INR, payable upfront for the selected billing period. Monthly equivalents and
        savings are rounded against the 1-month rate.
      </p>
    </div>
  );
}
