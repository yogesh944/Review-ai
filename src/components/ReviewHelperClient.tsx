'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, Star } from 'lucide-react';
import { buildGoogleReviewUrl } from '@/lib/google-review';
import type { Language } from '@/lib/types';

export interface PublicStoreInfo {
  slug: string;
  name: string;
  category: string;
  city: string | null;
  google_place_id: string;
  logo_url: string | null;
  accent_color: string;
}

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'hinglish', label: 'Hinglish' },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Needs work',
  2: 'Below average',
  3: 'Okay experience',
  4: 'Good experience',
  5: 'Loved it!',
};

export default function ReviewHelperClient({ store }: { store: PublicStoreInfo }) {
  const [language, setLanguage] = useState<Language>('en');
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [showPostHint, setShowPostHint] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const googleReviewUrl = buildGoogleReviewUrl(store.google_place_id);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function fetchSuggestion(nextRating: number, nextLanguage: Language) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);
    setCopyStatus('idle');
    setShowPostHint(false);

    try {
      const response = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: store.slug,
          rating: nextRating,
          language: nextLanguage,
        }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as {
        review?: string;
        error?: string;
      };

      if (controller.signal.aborted) return;

      if (!response.ok || !data.review) {
        setErrorMsg(
          data.error ||
            'Could not draft a suggestion right now. You can write your review below or tap Regenerate.'
        );
        return;
      }

      setReview(data.review);
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Suggestion request error:', err);
      setErrorMsg('Network issue while loading suggestion. Please tap Regenerate.');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }

  function handleSelectStar(starValue: number) {
    setRating(starValue);
    void fetchSuggestion(starValue, language);
  }

  function handleLanguageChange(nextLanguage: Language) {
    setLanguage(nextLanguage);
    if (rating !== null) {
      void fetchSuggestion(rating, nextLanguage);
    }
  }

  function handleRegenerate() {
    if (rating === null || isLoading) return;
    void fetchSuggestion(rating, language);
  }

  async function handleCopyAndOpenGoogle() {
    const textToCopy = review.trim();
    if (!textToCopy) return;

    // Log 'copy' event with keepalive so navigation doesn't drop it
    void fetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: store.slug,
        type: 'copy',
        rating: rating ?? undefined,
      }),
      keepalive: true,
    }).catch(() => {});

    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(textToCopy);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (copied) {
      setCopyStatus('copied');
    } else {
      setCopyStatus('fallback');
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.select();
        try {
          el.setSelectionRange(0, el.value.length);
        } catch {
          // Some browsers ignore setSelectionRange on non-focused elements
        }
      }
    }

    setShowPostHint(true);
    window.open(googleReviewUrl, '_blank', 'noopener,noreferrer');
  }

  const storeInitial = store.name.trim().charAt(0).toUpperCase() || 'R';

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#FAFAFA] text-[#1F2937]">
      {/* Full-width Header */}
      <header className="w-full border-b border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {store.logo_url && !logoFailed ? (
            <div className="w-11 h-11 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] p-1 shrink-0 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={store.logo_url}
                alt={`${store.name} logo`}
                className="w-full h-full object-contain"
                onError={() => setLogoFailed(true)}
              />
            </div>
          ) : (
            <div
              className="w-11 h-11 rounded-lg bg-[#EEF2FF] border border-[#4A6FDC]/25 text-[#4A6FDC] flex items-center justify-center text-lg font-bold shrink-0"
              aria-hidden="true"
            >
              {storeInitial}
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#1F2937] truncate">
              {store.name}
            </h1>
            <p className="text-xs text-[#6B7280] truncate">
              {store.category}
              {store.city ? ` · ${store.city}` : ''}
            </p>
          </div>
        </div>

        {/* Language Switcher */}
        <div
          className="inline-flex items-center border border-[#ECEEF2] rounded-lg overflow-hidden bg-[#FFFFFF]"
          role="group"
          aria-label="Language"
        >
          {LANGUAGES.map((lang, idx) => {
            const active = language === lang.value;
            return (
              <button
                key={lang.value}
                type="button"
                onClick={() => handleLanguageChange(lang.value)}
                className={`px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  idx > 0 ? 'border-l border-[#ECEEF2]' : ''
                } ${
                  active
                    ? 'bg-[#4A6FDC] text-white'
                    : 'bg-[#FFFFFF] text-[#6B7280] hover:text-[#1F2937] hover:bg-[#FAFAFA]'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Full-Viewport Workspace */}
      <main className="flex-1 flex flex-col lg:grid lg:grid-cols-12">
        {/* Left: Rating Selection */}
        <section className="lg:col-span-5 bg-[#EEF2FF] border-b lg:border-b-0 lg:border-r border-[#ECEEF2] px-5 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-14 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">
              Step 1 · Rating
            </p>
            <h2 className="mt-2.5 text-2xl sm:text-3xl font-semibold tracking-tight text-[#1F2937]">
              How was your experience?
            </h2>

            <div
              className="mt-6 grid grid-cols-5 gap-2.5 sm:gap-3 max-w-md"
              role="radiogroup"
              aria-label="Star rating"
            >
              {[1, 2, 3, 4, 5].map((starValue) => {
                const isFilled = rating !== null && starValue <= rating;
                const isSelected = rating === starValue;
                return (
                  <button
                    key={starValue}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                    onClick={() => handleSelectStar(starValue)}
                    className={`min-h-[54px] sm:min-h-[60px] rounded-lg flex items-center justify-center transition-colors active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6FDC] ${
                      isFilled
                        ? 'bg-[#FFFFFF] border-2 border-[#FBBF24]'
                        : 'bg-[#FFFFFF] border border-[#ECEEF2] hover:border-[#4A6FDC]'
                    }`}
                  >
                    <Star
                      className={`w-7 h-7 ${
                        isFilled
                          ? 'text-[#FBBF24] fill-[#FBBF24]'
                          : 'text-[#6B7280]/45 fill-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="mt-3.5 text-sm font-medium text-[#1F2937] min-h-[20px]">
              {rating !== null ? (
                <span>
                  {rating}/5 · {RATING_LABELS[rating]}
                </span>
              ) : (
                <span className="text-[#6B7280]">Tap a star to get a quick draft.</span>
              )}
            </p>
          </div>

          <div className="hidden lg:block pt-8 mt-10 border-t border-[#4A6FDC]/15 space-y-2 text-sm text-[#6B7280]">
            <p className="font-medium text-[#1F2937]">How it works</p>
            <p>1. Choose your rating and preferred language.</p>
            <p>2. Edit the draft so it matches your real visit.</p>
            <p>3. Copy and paste it directly on Google.</p>
          </div>
        </section>

        {/* Right: Review Draft & Posting */}
        <section className="flex-1 lg:col-span-7 bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 py-8 sm:py-10 lg:py-14 flex flex-col">
          {rating === null ? (
            <div className="flex-1 flex flex-col justify-center max-w-xl">
              <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">
                Step 2 · Review Draft
              </p>
              <p className="mt-2.5 text-lg sm:text-xl font-medium text-[#1F2937]">
                Select a star rating{' '}
                <span className="lg:hidden">above</span>
                <span className="hidden lg:inline">on the left</span> to draft a short starting review for {store.name}.
              </p>
              <p className="mt-2 text-sm text-[#6B7280]">
                You can edit every word before copying it to Google.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col max-w-2xl w-full">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-xs font-mono uppercase tracking-widest text-[#4A6FDC]">
                  Step 2 · Review Draft
                </p>
                <span className="text-xs text-[#6B7280]">
                  {LANGUAGES.find((l) => l.value === language)?.label}
                </span>
              </div>

              {isLoading ? (
                <div
                  className="flex-1 min-h-[200px] lg:min-h-[260px] rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] p-5 space-y-3 animate-pulse"
                  aria-busy="true"
                  aria-label="Drafting suggestion"
                >
                  <div className="h-4 bg-[#EEF2FF] rounded w-11/12" />
                  <div className="h-4 bg-[#EEF2FF] rounded w-full" />
                  <div className="h-4 bg-[#EEF2FF] rounded w-4/5" />
                  <div className="h-4 bg-[#EEF2FF] rounded w-2/3" />
                </div>
              ) : (
                <>
                  {errorMsg && (
                    <div className="mb-3 rounded-lg bg-[#FBBF24]/15 border border-[#FBBF24] px-4 py-3 text-sm text-[#1F2937]">
                      {errorMsg}
                    </div>
                  )}

                  <label htmlFor="review-draft" className="sr-only">
                    Suggested review text
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="review-draft"
                    rows={6}
                    value={review}
                    onChange={(e) => {
                      setReview(e.target.value);
                      if (copyStatus !== 'idle') setCopyStatus('idle');
                    }}
                    placeholder="Write your experience here..."
                    className="w-full flex-1 min-h-[190px] lg:min-h-[260px] rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-4 py-3.5 text-base text-[#1F2937] leading-relaxed focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />

                  <p className="mt-2 text-xs text-[#6B7280]">
                    Edit this so it matches your real experience.
                  </p>
                </>
              )}

              {/* Actions */}
              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={isLoading || review.trim().length === 0}
                  onClick={handleCopyAndOpenGoogle}
                  className="flex-1 min-h-[52px] rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-5 py-3 text-base font-semibold text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50 active:scale-[0.99]"
                >
                  {copyStatus === 'copied' ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <Copy className="w-5 h-5" />
                  )}
                  <span>Copy &amp; open Google</span>
                  <ExternalLink className="w-4 h-4 opacity-85" />
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleRegenerate}
                  className="min-h-[52px] sm:w-44 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-4 py-3 text-sm font-semibold text-[#1F2937] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
              </div>

              {copyStatus === 'fallback' && (
                <p className="mt-3 text-sm font-semibold text-[#1F2937] bg-[#FBBF24]/15 border border-[#FBBF24] rounded-lg px-4 py-2.5">
                  Press and hold the text above to copy it manually.
                </p>
              )}

              {showPostHint && (
                <div className="mt-4 rounded-lg bg-[#2F855A]/10 border border-[#2F855A]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#2F855A]">
                    {copyStatus === 'copied'
                      ? 'Copied! Paste your review on Google and tap Post.'
                      : 'Paste your review on Google and tap Post.'}
                  </p>
                  <a
                    href={googleReviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold underline text-[#2F855A] hover:opacity-80"
                  >
                    Open Google review page
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
        <span>{store.name}</span>
        <span>Suggestions are drafts. You post the review yourself.</span>
      </footer>
    </div>
  );
}
