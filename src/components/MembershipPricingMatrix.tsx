'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, CreditCard, Lock, Sparkles, Star } from 'lucide-react';
import {
  BILLING_INTERVALS,
  MEMBERSHIP_TIERS,
  getBillingPlan,
} from '@/lib/billing';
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
  const [globalInterval, setGlobalInterval] = useState<BillingInterval>('1y');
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
      setGlobalInterval(plan.interval);
      setCardIntervals({
        silver: plan.interval,
        gold: plan.interval,
        platinum: plan.interval,
      });
    }
  }, [initialSelectedPlanId]);

  function handleGlobalIntervalChange(next: BillingInterval) {
    setGlobalInterval(next);
    setCardIntervals({
      silver: next,
      gold: next,
      platinum: next,
    });
  }

  function handleCardIntervalChange(membershipId: MembershipId, next: BillingInterval) {
    setCardIntervals((prev) => ({
      ...prev,
      [membershipId]: next,
    }));
  }

  const currentPlanMeta = getBillingPlan(currentPlanTier);

  return (
    <div className="space-y-8">
      {/* Hostinger-style Billing Cycle Switcher */}
      <div className="flex flex-col items-center gap-3">
        <div
          className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#E7E4DA] bg-white p-1.5 shadow-xs"
          role="group"
          aria-label="Choose billing duration"
        >
          {BILLING_INTERVALS.map((cycle) => {
            const active = globalInterval === cycle.id;
            return (
              <button
                key={cycle.id}
                type="button"
                onClick={() => handleGlobalIntervalChange(cycle.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                  active
                    ? 'bg-[#1C1B18] text-white shadow-xs'
                    : 'text-[#6B675E] hover:bg-[#F4F2EA] hover:text-[#1C1B18]'
                }`}
              >
                <span>{cycle.label}</span>
                {cycle.badgeText && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      cycle.isRecommended
                        ? active
                          ? 'bg-[#F5DE4B] text-[#1C1B18]'
                          : 'bg-[#FBF4C4] text-[#1C1B18] border border-[#EDD600]'
                        : active
                          ? 'bg-white/15 text-[#F5DE4B]'
                          : 'bg-[#F4F2EA] text-[#1C1B18]'
                    }`}
                  >
                    {cycle.isRecommended ? `Recommended · ${cycle.badgeText}` : cycle.badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#6B675E] text-center">
          Choose a longer plan and save up to <strong className="text-[#1C1B18]">30%</strong> · 1 Year is recommended in every membership
        </p>
      </div>

      {/* 3 Membership Cards */}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {MEMBERSHIP_TIERS.map((tier) => {
          const activeInterval = cardIntervals[tier.id] ?? '1y';
          const selectedPlan =
            tier.plans.find((p) => p.interval === activeInterval) ??
            tier.plans.find((p) => p.recommended) ??
            tier.plans[0];

          const isGold = tier.isPopular;
          const isPlatinum = tier.id === 'platinum';
          const isBuying = loadingPlanId === selectedPlan.id;
          const isCurrentTier = currentPlanMeta?.membershipId === tier.id && hasActiveAccess;

          return (
            <div
              key={tier.id}
              className={`flex flex-col rounded-2xl border bg-white overflow-hidden transition-shadow ${
                isGold
                  ? 'border-[#EDD600] ring-2 ring-[#F5DE4B] shadow-[0_22px_50px_-24px_rgba(28,27,24,0.28)]'
                  : 'border-[#E7E4DA] shadow-[0_8px_24px_-18px_rgba(28,27,24,0.16)]'
              }`}
            >
              {/* Dark Editorial Header Card (Bizleap + Hostinger Hybrid) */}
              <div className="bg-[#1C1B18] text-white p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3
                      className={`text-xl font-extrabold tracking-tight ${
                        isGold || isPlatinum ? 'text-[#F5DE4B]' : 'text-white'
                      }`}
                    >
                      {tier.name}
                    </h3>
                    {isCurrentTier && (
                      <span className="rounded-full bg-[#1E8E4E] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        Active
                      </span>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isGold
                        ? 'bg-[#F5DE4B] text-[#1C1B18]'
                        : isPlatinum
                          ? 'bg-white/15 text-[#F5DE4B] border border-[#F5DE4B]/40'
                          : 'bg-white/10 text-[#E7E4DA]'
                    }`}
                  >
                    {isGold && <Sparkles className="w-3 h-3" />}
                    {tier.badge}
                  </span>
                </div>

                <p className="mt-2 text-xs text-[#B9B5A8] min-h-[32px]">{tier.tagline}</p>

                {/* Monthly Effective Price Display */}
                <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold tracking-tight text-white">
                    ₹{selectedPlan.effectiveMonthlyInr.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-mono text-[#B9B5A8]">/ month</span>
                  {selectedPlan.savingsPct > 0 && (
                    <>
                      <span className="text-xs font-mono text-[#8E8A7E] line-through">
                        ₹{tier.baseMonthlyInr.toLocaleString('en-IN')}
                      </span>
                      <span className="rounded-full bg-[#F5DE4B] px-2 py-0.5 text-[11px] font-extrabold text-[#1C1B18]">
                        Save {selectedPlan.savingsPct}%
                      </span>
                    </>
                  )}
                </div>

                <p className="mt-2 text-xs font-mono text-[#D8D4C8]">
                  ₹{selectedPlan.priceInr.toLocaleString('en-IN')} billed upfront for{' '}
                  {selectedPlan.intervalLabel} ({selectedPlan.durationDays}d)
                </p>
              </div>

              {/* Card Body */}
              <div className="flex-1 flex flex-col justify-between p-5 sm:p-6 space-y-6">
                <div className="space-y-5">
                  {/* Clickable Duration Matrix inside each card */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
                      <span>Select duration</span>
                      <span>Upfront / Savings</span>
                    </div>

                    <div className="space-y-1.5" role="radiogroup" aria-label={`${tier.name} durations`}>
                      {tier.plans.map((planOption) => {
                        const isSelected = selectedPlan.id === planOption.id;
                        return (
                          <button
                            key={planOption.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => handleCardIntervalChange(tier.id, planOption.interval)}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
                              isSelected
                                ? 'border-[#1C1B18] bg-[#FBF4C4]/70 ring-1 ring-[#1C1B18]'
                                : 'border-[#E7E4DA] bg-[#FBFAF6] hover:border-[#DAD6C9] hover:bg-[#F4F2EA]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  isSelected
                                    ? 'border-[#1C1B18] bg-[#1C1B18] text-white'
                                    : 'border-[#C9C5B8] bg-white'
                                }`}
                              >
                                {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-[#F5DE4B]" />}
                              </span>
                              <span className="text-xs sm:text-sm font-bold text-[#1C1B18] truncate">
                                {planOption.intervalLabel}
                              </span>
                              {planOption.recommended && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F5DE4B] border border-[#EDD600] px-2 py-0.5 text-[10px] font-extrabold text-[#1C1B18] shrink-0">
                                  <Star className="w-2.5 h-2.5 fill-[#1C1B18]" />
                                  Recommended
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right">
                                <div className="text-xs sm:text-sm font-extrabold font-mono text-[#1C1B18]">
                                  ₹{planOption.priceInr.toLocaleString('en-IN')}
                                </div>
                                <div className="text-[10px] font-mono text-[#6B675E]">
                                  ₹{planOption.effectiveMonthlyInr.toLocaleString('en-IN')}/mo
                                </div>
                              </div>
                              {planOption.savingsPct > 0 ? (
                                <span className="rounded-md bg-[#F5DE4B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1C1B18]">
                                  -{planOption.savingsPct}%
                                </span>
                              ) : (
                                <span className="rounded-md bg-[#E7E4DA] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B675E]">
                                  Base
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Primary Action Button */}
                  <div>
                    {mode === 'landing' ? (
                      <Link
                        href={
                          isSignedIn
                            ? `/billing?plan=${selectedPlan.id}`
                            : `/signup?plan=${selectedPlan.id}`
                        }
                        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                          isGold
                            ? 'bg-[#1C1B18] hover:bg-[#35332D] text-white'
                            : 'bg-[#F5DE4B] hover:bg-[#EDD600] text-[#1C1B18]'
                        }`}
                      >
                        <span>
                          {isSignedIn
                            ? `Choose ${tier.name} · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`
                            : `Get ${tier.name} · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`}
                        </span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled || loadingPlanId !== null}
                        onClick={() => onSelectCheckoutPlan?.(selectedPlan.id)}
                        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                          isGold
                            ? 'bg-[#1C1B18] hover:bg-[#35332D] text-white'
                            : 'bg-[#F5DE4B] hover:bg-[#EDD600] text-[#1C1B18]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>
                          {isBuying
                            ? 'Opening Razorpay...'
                            : hasActiveAccess
                              ? `Activate ${tier.name} (+${selectedPlan.durationDays}d) · ₹${selectedPlan.priceInr.toLocaleString('en-IN')}`
                              : `Pay ₹${selectedPlan.priceInr.toLocaleString('en-IN')} with Razorpay`}
                        </span>
                      </button>
                    )}
                    <p className="mt-2 text-center text-[11px] text-[#6B675E]">
                      UPI · Cards · Netbanking · Instant activation
                    </p>
                  </div>

                  {/* Membership Feature Unlocks */}
                  <div className="border-t border-[#E7E4DA] pt-5">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E] mb-3">
                      {tier.name} Features Unlocked
                    </p>
                    <ul className="space-y-2.5 text-xs sm:text-sm">
                      {tier.features.map((feat) => (
                        <li
                          key={feat.label}
                          className={`flex items-start justify-between gap-2 ${
                            feat.unlocked ? 'text-[#1C1B18]' : 'text-[#8E8A7E]'
                          }`}
                        >
                          <span className="flex items-start gap-2">
                            {feat.unlocked ? (
                              <Check
                                className="h-4 w-4 text-[#1E8E4E] shrink-0 mt-0.5"
                                strokeWidth={2.5}
                              />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-[#A39E93] shrink-0 mt-0.5" />
                            )}
                            <span className={feat.unlocked ? 'font-medium' : 'line-through decoration-[#C9C5B8]'}>
                              {feat.label}
                            </span>
                          </span>
                          {!feat.unlocked && feat.requiresTier && (
                            <span className="shrink-0 rounded-full border border-[#E7E4DA] bg-[#F4F2EA] px-2 py-0.5 text-[10px] font-semibold text-[#6B675E]">
                              {feat.requiresTier}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pricing Transparency Footnote */}
      <p className="text-center text-xs text-[#6B675E]">
        All prices in INR. Total is payable upfront for the selected duration. Monthly equivalents and
        savings are rounded against the standard 1-month rate.
      </p>
    </div>
  );
}
