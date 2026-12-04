'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { buildGoogleReviewUrl } from '@/lib/google-review';
import type { Language } from '@/lib/types';
import {
  buildInstantWhatsappTemplate,
  buildWhatsappUrl,
  FEEDBACK_ISSUE_TAGS,
  normalizeWhatsappNumber,
} from '@/lib/whatsapp';

export interface PublicStoreInfo {
  slug: string;
  name: string;
  category: string;
  city: string | null;
  google_place_id: string;
  whatsapp_number: string | null;
  keywords: string[];
  logo_url: string | null;
  accent_color: string;
}

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'HI' },
  { value: 'hinglish', label: 'Hinglish' },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Needs work',
  2: 'Below average',
  3: 'Okay experience',
  4: 'Good experience',
  5: 'Excellent!',
};

const glass =
  'border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)]';

export default function ReviewHelperClient({ store }: { store: PublicStoreInfo }) {
  const recommendedKeywords = Array.isArray(store.keywords)
    ? store.keywords.slice(0, 5)
    : [];
  const validWhatsappNumber = normalizeWhatsappNumber(store.whatsapp_number);

  const [language, setLanguage] = useState<Language>('en');
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [selectedKeywords, setSelectedKeywords] = useState<string[]>(recommendedKeywords);
  const [selectedIssueTags, setSelectedIssueTags] = useState<string[]>([]);
  const [hasEditedLowRating, setHasEditedLowRating] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [showPostHint, setShowPostHint] = useState(false);
  const [whatsappSent, setWhatsappSent] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const googleReviewUrl = buildGoogleReviewUrl(store.google_place_id);
  const isLowRating = rating !== null && rating <= 3;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function fetchSuggestion(params: {
    nextRating: number;
    nextLanguage: Language;
    nextKeywords?: string[];
    nextIssueTags?: string[];
  }) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);
    setCopyStatus('idle');
    setShowPostHint(false);
    setWhatsappSent(false);

    try {
      const response = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: store.slug,
          rating: params.nextRating,
          language: params.nextLanguage,
          selectedKeywords:
            params.nextRating >= 4 ? (params.nextKeywords ?? selectedKeywords) : undefined,
          issueTags:
            params.nextRating <= 3 ? (params.nextIssueTags ?? selectedIssueTags) : undefined,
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
            'Could not draft a suggestion right now. You can edit the message below or try again.'
        );
        return;
      }

      setReview(data.review);
      if (params.nextRating <= 3) {
        setHasEditedLowRating(true);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Suggestion request error:', err);
      setErrorMsg('Network issue while loading suggestion. Please try again.');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }

  function applyInstantWhatsappTemplate(
    nextRating: number,
    nextLanguage: Language,
    nextTags: string[]
  ) {
    abortRef.current?.abort();
    setIsLoading(false);
    setErrorMsg(null);
    setCopyStatus('idle');
    setShowPostHint(false);
    setWhatsappSent(false);
    setReview(
      buildInstantWhatsappTemplate({
        storeName: store.name,
        rating: nextRating,
        language: nextLanguage,
        issueTagIds: nextTags,
      })
    );
  }

  function handleSelectStar(starValue: number) {
    setRating(starValue);
    if (starValue <= 3) {
      setHasEditedLowRating(false);
      applyInstantWhatsappTemplate(starValue, language, selectedIssueTags);
    } else {
      void fetchSuggestion({
        nextRating: starValue,
        nextLanguage: language,
        nextKeywords: selectedKeywords,
      });
    }
  }

  function handleLanguageChange(nextLanguage: Language) {
    setLanguage(nextLanguage);
    if (rating === null) return;

    if (rating <= 3) {
      if (!hasEditedLowRating) {
        applyInstantWhatsappTemplate(rating, nextLanguage, selectedIssueTags);
      }
    } else {
      void fetchSuggestion({
        nextRating: rating,
        nextLanguage: nextLanguage,
        nextKeywords: selectedKeywords,
      });
    }
  }

  function handleToggleIssueTag(tagId: string) {
    const nextTags = selectedIssueTags.includes(tagId)
      ? selectedIssueTags.filter((id) => id !== tagId)
      : [...selectedIssueTags, tagId];
    setSelectedIssueTags(nextTags);

    if (rating !== null && rating <= 3 && !hasEditedLowRating) {
      applyInstantWhatsappTemplate(rating, language, nextTags);
    }
  }

  function handleToggleKeyword(kw: string) {
    const nextKeywords = selectedKeywords.includes(kw)
      ? selectedKeywords.filter((item) => item !== kw)
      : [...selectedKeywords, kw];
    setSelectedKeywords(nextKeywords);
  }

  function handleRegenerate() {
    if (rating === null || isLoading) return;
    void fetchSuggestion({
      nextRating: rating,
      nextLanguage: language,
      nextKeywords: selectedKeywords,
      nextIssueTags: selectedIssueTags,
    });
  }

  async function handleCopyAndOpenGoogle() {
    const textToCopy = review.trim();
    if (!textToCopy) return;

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

  function handleSendWhatsapp() {
    const message = review.trim();
    if (!message || !validWhatsappNumber) return;

    void fetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: store.slug,
        type: 'whatsapp',
        rating: rating ?? undefined,
      }),
      keepalive: true,
    }).catch(() => {});

    setWhatsappSent(true);
    const whatsappUrl = buildWhatsappUrl(validWhatsappNumber, message);
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  }

  const storeInitial =
    store.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || 'RB';

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      {/* Sunshine Yellow Ambient Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-28 top-32 h-[340px] w-[340px] rounded-full bg-[#EDD600]/35 blur-[100px]" />
        <div className="absolute -right-28 top-20 h-[340px] w-[340px] rounded-full bg-[#FDE68A]/55 blur-[100px]" />
      </div>

      {/* Floating Glass Header */}
      <header className="sticky top-3 z-40 px-3 sm:px-6">
        <div className={`${glass} mx-auto max-w-5xl rounded-full px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            {store.logo_url && !logoFailed ? (
              <div className="w-10 h-10 rounded-2xl border border-[#EFE6B0] bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-xs">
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
                className="w-10 h-10 rounded-2xl bg-[#EDD600] text-[#0F172A] flex items-center justify-center text-xs font-bold shrink-0 shadow-xs"
                aria-hidden="true"
              >
                {storeInitial}
              </div>
            )}

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-[#0F172A] truncate">
                {store.name}
              </h1>
              <p className="text-[11px] sm:text-xs text-[#475569] truncate">
                {store.category}
                {store.city ? ` · ${store.city}` : ''}
              </p>
            </div>
          </div>

          {/* Pill Language Switcher */}
          <div
            className="inline-flex items-center rounded-full bg-[#FFFBE6] border border-[#EFE6B0] p-1 shrink-0"
            role="group"
            aria-label="Language"
          >
            {LANGUAGES.map((lang) => {
              const active = language === lang.value;
              return (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() => handleLanguageChange(lang.value)}
                  className={`rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#EDD600] text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-7 sm:py-10 flex flex-col">
        <div className="flex-1 rounded-[2rem] border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Star Rating */}
          <section className="lg:col-span-5 bg-gradient-to-br from-[#FFFCE0] via-[#FFFBEB] to-[#FEF3C7] border-b lg:border-b-0 lg:border-r border-[#EFE6B0] p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#EFE6B0] px-3 py-1 text-[11px] font-semibold text-[#854D0E]">
                Step 1 · Quick Rating
              </span>
              <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                How was your experience?
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#475569]">
                No sign-in required. Takes less than 15 seconds.
              </p>

              <div
                className="mt-6 grid grid-cols-5 gap-2 sm:gap-2.5 max-w-md"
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
                      className={`min-h-[56px] sm:min-h-[62px] rounded-2xl flex items-center justify-center transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4BE00] ${
                        isFilled
                          ? 'bg-white border-2 border-[#EDD600] shadow-sm shadow-[#EDD600]/30'
                          : 'bg-white/90 border border-[#EFE6B0] hover:border-[#EDD600] hover:bg-white'
                      }`}
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          isFilled
                            ? 'text-[#CA8A04] fill-[#EDD600]'
                            : 'text-[#CBD5E1] fill-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-sm font-semibold min-h-[22px]">
                {rating !== null ? (
                  <span className="text-[#854D0E]">
                    {rating}/5 · {RATING_LABELS[rating]}
                  </span>
                ) : (
                  <span className="font-medium text-[#64748B]">Tap a star to continue.</span>
                )}
              </p>
            </div>

            <div className="hidden lg:block pt-6 mt-8 border-t border-[#EFE6B0] space-y-2 text-xs text-[#475569]">
              <p className="font-bold text-[#0F172A] text-sm">How it works</p>
              {isLowRating ? (
                <>
                  <p>1. Pick any quick issue tags that apply.</p>
                  <p>2. Adjust the message or polish it with AI.</p>
                  <p>3. Send directly to {store.name} on WhatsApp.</p>
                </>
              ) : (
                <>
                  <p>1. Tap stars and highlight what you liked.</p>
                  <p>2. Edit the draft so it matches your visit.</p>
                  <p>3. Copy and paste directly onto Google.</p>
                </>
              )}
            </div>
          </section>

          {/* Right: WhatsApp Care OR Google Review Draft */}
          <section className="lg:col-span-7 bg-white/95 p-6 sm:p-8 lg:p-10 flex flex-col">
            {rating === null ? (
              <div className="flex-1 flex flex-col justify-center max-w-lg py-6">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#EDD600] px-3 py-1 text-[11px] font-semibold text-[#0F172A]">
                  <Sparkles className="w-3.5 h-3.5" /> Step 2 · Feedback
                </span>
                <h3 className="mt-3 text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
                  Tap a star{' '}
                  <span className="lg:hidden">above</span>
                  <span className="hidden lg:inline">on the left</span> to share your experience with {store.name}.
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#64748B]">
                  4–5 stars prepares an editable Google review draft with store highlights; 1–3 stars lets you message the team privately on WhatsApp.
                </p>
              </div>
            ) : isLowRating ? (
              <div className="flex-1 flex flex-col w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDD600] px-3 py-1 text-[11px] font-semibold text-[#0F172A]">
                    <MessageCircle className="w-3.5 h-3.5" /> Step 2 · Direct WhatsApp Care
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">Private to {store.name}</span>
                </div>

                <p className="text-sm text-[#475569] mb-3">
                  We want to make this right. Pick any areas to improve and send directly to our team on WhatsApp:
                </p>

                <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Quick issue tags">
                  {FEEDBACK_ISSUE_TAGS.map((tag) => {
                    const active = selectedIssueTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleToggleIssueTag(tag.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                          active
                            ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-xs'
                            : 'bg-[#FFFEF7] border-[#EFE6B0] text-[#475569] hover:border-[#EDD600] hover:text-[#0F172A]'
                        }`}
                      >
                        {tag.labels[language]}
                      </button>
                    );
                  })}
                </div>

                {isLoading ? (
                  <div
                    className="flex-1 min-h-[180px] rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] p-5 space-y-3 animate-pulse"
                    aria-busy="true"
                    aria-label="Drafting feedback with AI"
                  >
                    <div className="h-4 bg-[#FEF08A] rounded-full w-11/12" />
                    <div className="h-4 bg-[#FEF08A] rounded-full w-full" />
                    <div className="h-4 bg-[#FEF08A] rounded-full w-4/5" />
                  </div>
                ) : (
                  <>
                    {errorMsg && (
                      <div className="mb-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
                        {errorMsg}
                      </div>
                    )}

                    <label htmlFor="whatsapp-feedback" className="sr-only">
                      WhatsApp feedback message
                    </label>
                    <textarea
                      ref={textareaRef}
                      id="whatsapp-feedback"
                      rows={5}
                      value={review}
                      onChange={(e) => {
                        setReview(e.target.value);
                        setHasEditedLowRating(true);
                        if (whatsappSent) setWhatsappSent(false);
                      }}
                      placeholder="Write what could be improved..."
                      className="w-full flex-1 min-h-[170px] rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-4 py-3.5 text-sm sm:text-base text-[#0F172A] leading-relaxed focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35"
                    />

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span>Instant template ready — edit freely or polish with AI.</span>
                      {hasEditedLowRating && (
                        <button
                          type="button"
                          onClick={() => {
                            setHasEditedLowRating(false);
                            applyInstantWhatsappTemplate(rating, language, selectedIssueTags);
                          }}
                          className="text-[#854D0E] font-semibold hover:underline"
                        >
                          Reset template
                        </button>
                      )}
                    </div>
                  </>
                )}

                {!validWhatsappNumber && (
                  <div className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
                    This store hasn&apos;t added a WhatsApp number yet. Ask the store owner to add it in their dashboard.
                  </div>
                )}

                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isLoading || !validWhatsappNumber || review.trim().length === 0}
                    onClick={handleSendWhatsapp}
                    className="flex-1 min-h-[52px] rounded-full bg-[#EDD600] hover:bg-[#DEC800] px-6 py-3 text-sm sm:text-base font-bold text-[#0F172A] shadow-lg shadow-[#EDD600]/30 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Send Feedback on WhatsApp</span>
                    <ExternalLink className="w-4 h-4 opacity-80" />
                  </button>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleRegenerate}
                    className="min-h-[52px] sm:w-44 rounded-full border border-[#EFE6B0] bg-white hover:border-[#EDD600] px-5 py-3 text-sm font-semibold text-[#0F172A] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Sparkles className={`w-4 h-4 text-[#A16207] ${isLoading ? 'animate-pulse' : ''}`} />
                    <span>Draft with AI</span>
                  </button>
                </div>

                {whatsappSent && validWhatsappNumber && (
                  <div className="mt-4 rounded-2xl bg-[#FEF9C3] border border-[#EDD600] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      WhatsApp opened with your feedback message. Tap Send in WhatsApp.
                    </p>
                    <a
                      href={buildWhatsappUrl(validWhatsappNumber, review)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold underline text-[#854D0E]"
                    >
                      Open WhatsApp again
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col w-full">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] border border-[#EDD600] px-3 py-1 text-[11px] font-semibold text-[#854D0E]">
                    <Sparkles className="w-3.5 h-3.5 text-[#A16207]" /> Step 2 · Google Review Draft
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">Editable before posting</span>
                </div>

                {recommendedKeywords.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-semibold text-[#475569]">
                        Highlights for {store.name}:
                      </p>
                      <span className="text-[11px] text-[#64748B]">
                        Tap to include, then Regenerate
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Recommended brand keywords">
                      {recommendedKeywords.map((kw) => {
                        const active = selectedKeywords.includes(kw);
                        return (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => handleToggleKeyword(kw)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                              active
                                ? 'bg-[#EDD600] border-[#D4BE00] text-[#0F172A] shadow-xs'
                                : 'bg-[#FFFEF7] border-[#EFE6B0] text-[#64748B] hover:border-[#EDD600] hover:text-[#0F172A]'
                            }`}
                          >
                            {kw}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isLoading ? (
                  <div
                    className="flex-1 min-h-[200px] rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] p-5 space-y-3 animate-pulse"
                    aria-busy="true"
                    aria-label="Drafting suggestion"
                  >
                    <div className="h-4 bg-[#FEF08A] rounded-full w-11/12" />
                    <div className="h-4 bg-[#FEF08A] rounded-full w-full" />
                    <div className="h-4 bg-[#FEF08A] rounded-full w-4/5" />
                    <div className="h-4 bg-[#FEF08A] rounded-full w-2/3" />
                  </div>
                ) : (
                  <>
                    {errorMsg && (
                      <div className="mb-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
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
                      className="w-full flex-1 min-h-[180px] rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-4 py-3.5 text-sm sm:text-base text-[#0F172A] leading-relaxed focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35"
                    />

                    <p className="mt-2 text-xs text-[#64748B]">
                      Edit this so it matches your real experience.
                    </p>
                  </>
                )}

                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isLoading || review.trim().length === 0}
                    onClick={handleCopyAndOpenGoogle}
                    className="flex-1 min-h-[52px] rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-6 py-3 text-sm sm:text-base font-semibold text-white shadow-lg shadow-[#0F172A]/20 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {copyStatus === 'copied' ? (
                      <Check className="w-5 h-5 text-[#EDD600]" />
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
                    className="min-h-[52px] sm:w-44 rounded-full border border-[#EFE6B0] bg-white hover:border-[#EDD600] px-5 py-3 text-sm font-semibold text-[#0F172A] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 text-[#A16207] ${isLoading ? 'animate-spin' : ''}`} />
                    <span>Regenerate</span>
                  </button>
                </div>

                {copyStatus === 'fallback' && (
                  <p className="mt-3 text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5">
                    Press and hold the text above to copy it manually.
                  </p>
                )}

                {showPostHint && (
                  <div className="mt-4 rounded-2xl bg-[#FEF9C3] border border-[#EDD600] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {copyStatus === 'copied'
                        ? 'Copied! Paste your review on Google and tap Post.'
                        : 'Paste your review on Google and tap Post.'}
                    </p>
                    <a
                      href={googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold underline text-[#854D0E]"
                    >
                      Open Google review page
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="relative border-t border-[#EFE6B0] bg-white px-5 sm:px-12 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        <span className="font-bold text-[#0F172A]">{store.name}</span>
        <span>
          {isLowRating
            ? 'Direct private feedback via WhatsApp.'
            : 'Suggestions are drafts. Customers review and post themselves.'}
        </span>
      </footer>
    </div>
  );
}
