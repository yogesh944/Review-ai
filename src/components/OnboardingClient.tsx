'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, LogOut, MapPin, Sparkles } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { BRAND_CATEGORY_PRESETS } from '@/lib/constants';
import type { BrandProfile } from '@/lib/types';

const glass =
  'border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)]';

const inputClass =
  'w-full rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35';

export default function OnboardingClient({ profile }: { profile: BrandProfile }) {
  const router = useRouter();

  const initialPreset = BRAND_CATEGORY_PRESETS.find(
    (p) => p.toLowerCase() === (profile.brand_category ?? '').trim().toLowerCase()
  );

  const [brandName, setBrandName] = useState(profile.brand_name ?? '');
  const [categorySelect, setCategorySelect] = useState<string>(
    initialPreset
      ? initialPreset
      : profile.brand_category
        ? '__other__'
        : BRAND_CATEGORY_PRESETS[0]
  );
  const [customCategory, setCustomCategory] = useState(
    initialPreset ? '' : (profile.brand_category ?? '')
  );
  const [city, setCity] = useState(profile.city ?? '');
  const [country, setCountry] = useState(profile.country ?? 'India');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const effectiveCategory =
    categorySelect === '__other__' ? customCategory.trim() : categorySelect;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!effectiveCategory) {
      setError('Please select or enter your business category.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_name: brandName,
          brand_category: effectiveCategory,
          city,
          country,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not save your brand profile.');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setError('Network error while saving profile.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[720px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-32 top-44 h-[380px] w-[380px] rounded-full bg-[#EDD600]/35 blur-[100px]" />
        <div className="absolute -right-32 top-36 h-[380px] w-[380px] rounded-full bg-[#FDE68A]/55 blur-[100px]" />
      </div>

      <header className="sticky top-3 z-50 px-3 sm:px-6">
        <nav className={`${glass} mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full pl-3 sm:pl-3.5 pr-3`}>
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#475569] font-mono">{profile.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/85 hover:bg-white border border-[#EFE6B0] px-4 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-lg rounded-[2rem] border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] p-7 sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDD600] px-3.5 py-1 text-xs font-semibold text-[#0F172A]">
            <Sparkles className="w-3.5 h-3.5" />
            Step 1 of 1 · Brand Profile
          </span>
          <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Tell us about your brand
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            We use these details to pre-fill your store setup, AI review keywords, and workspace defaults.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="onboard-brand-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
                Brand / Company Name *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="onboard-brand-name"
                  type="text"
                  required
                  maxLength={120}
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Bizleap Marketing"
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="onboard-category" className="block text-xs font-semibold text-[#0F172A] mb-1">
                What kind of brand are you? *
              </label>
              <select
                id="onboard-category"
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
                className={inputClass}
              >
                {BRAND_CATEGORY_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
                <option value="__other__">Other (Specify)</option>
              </select>
              {categorySelect === '__other__' && (
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Photography Studio"
                  className={`mt-2 ${inputClass}`}
                />
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onboard-city" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  City / Location *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="onboard-city"
                    type="text"
                    required
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Nagpur"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="onboard-country" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Country
                </label>
                <input
                  id="onboard-country"
                  type="text"
                  maxLength={80}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="India"
                  className={inputClass}
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0F172A]/20 transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              <span>{isSaving ? 'Saving...' : 'Continue to my dashboard'}</span>
              {!isSaving && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
