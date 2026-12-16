'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, LogOut, MapPin, Sparkles } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { BRAND_CATEGORY_PRESETS } from '@/lib/constants';
import type { BrandProfile } from '@/lib/types';

const inputClass =
  'w-full rounded-lg border border-[#DAD6C9] bg-white px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder:text-[#8A867B] transition-colors focus:outline-none focus:border-[#1C1B18] focus:ring-2 focus:ring-[#F5DE4B]/60';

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
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not save your brand profile.');
        return;
      }

      router.push(data.redirectTo || '/billing');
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
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#6B675E] font-mono">{profile.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.22)] p-7 sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5DE4B] px-3.5 py-1 text-xs font-semibold text-[#1C1B18]">
            <Sparkles className="w-3.5 h-3.5" />
            Step 1 of 1 · Brand Profile
          </span>
          <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1B18]">
            Tell us about your brand
          </h1>
          <p className="mt-1.5 text-sm text-[#6B675E]">
            We use these details to pre-fill your store setup, AI review keywords, and workspace defaults.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="onboard-brand-name" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                Brand / Company Name *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
              <label htmlFor="onboard-category" className="block text-xs font-semibold text-[#1C1B18] mb-1">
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
                <label htmlFor="onboard-city" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                  City / Location *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                <label htmlFor="onboard-country" className="block text-xs font-semibold text-[#1C1B18] mb-1">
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
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-6 py-3.5 text-sm font-semibold text-white transition-colors disabled:opacity-50"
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
