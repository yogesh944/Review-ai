'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
import { GoogleIcon, WhatsAppIcon } from '@/components/BrandIcons';
import { BRAND_CATEGORY_PRESETS } from '@/lib/constants';

type AuthMode = 'login' | 'signup' | 'forgot';

const ERROR_MESSAGES: Record<string, string> = {
  auth_not_configured:
    'Google/Email auth needs NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment variables.',
  oauth_denied: 'Google sign-in was cancelled. Try again or sign in with email.',
  oauth_failed: 'Unable to complete Google sign-in. Please try again.',
  oauth_start_failed:
    'Could not connect to Google sign-in. Verify Google provider is enabled in Supabase Auth.',
  rate_limited: 'Too many sign-in requests. Please wait a minute and try again.',
  profile_sync:
    'Signed in, but could not initialize your brand profile. Verify SUPABASE_SERVICE_ROLE_KEY and database schema setup.',
};

const inputClass =
  'w-full rounded-lg border border-[#DAD6C9] bg-white px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder:text-[#8A867B] transition-colors focus:outline-none focus:border-[#1C1B18] focus:ring-2 focus:ring-[#F5DE4B]/60';

const darkButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] text-white font-semibold transition-colors disabled:opacity-50';

export default function AuthCard({
  initialMode,
  authConfigured,
  initialErrorCode,
}: {
  initialMode: 'login' | 'signup';
  authConfigured: boolean;
  initialErrorCode?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [categorySelect, setCategorySelect] = useState<string>(BRAND_CATEGORY_PRESETS[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('India');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    initialErrorCode ? (ERROR_MESSAGES[initialErrorCode] ?? 'Authentication error. Please try again.') : null
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const effectiveCategory =
    categorySelect === '__other__' ? customCategory.trim() : categorySelect;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        if (!res.ok) {
          setError(data.error || 'Could not request password reset.');
          return;
        }
        setInfoMessage(
          data.message || 'If an account exists for that email, a password reset link has been sent.'
        );
        return;
      }

      if (mode === 'signup') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            full_name: fullName || undefined,
            brand_name: brandName,
            brand_category: effectiveCategory,
            city,
            country,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          needsEmailVerification?: boolean;
          message?: string;
          redirectTo?: string;
        };
        if (!res.ok) {
          setError(data.error || 'Could not create your brand account.');
          return;
        }
        if (data.needsEmailVerification) {
          setInfoMessage(
            data.message ||
              'Account created! Check your email inbox and confirm your email to sign in.'
          );
          return;
        }
        router.push(data.redirectTo || '/admin');
        router.refresh();
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        return;
      }

      router.push(data.redirectTo || '/admin');
      router.refresh();
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setInfoMessage(null);
  }

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <nav className="flex h-16 w-full items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1B18] transition-colors"
          >
            Back to home
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex items-center w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-10 sm:py-14">
        <div className="w-full rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.22)] overflow-hidden grid lg:grid-cols-12">
          {/* Left Editorial Showcase Panel */}
          <section className="lg:col-span-5 bg-[#F4F2EA] border-b lg:border-b-0 lg:border-r border-[#E7E4DA] p-7 sm:p-10 xl:p-12 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E7E4DA] bg-white py-1.5 pl-2.5 pr-3.5 text-xs font-semibold text-[#6B675E]">
                <span className="flex -space-x-1">
                  <GoogleIcon className="h-4 w-4 rounded-full bg-white ring-2 ring-white" />
                  <WhatsAppIcon className="h-4 w-4 rounded-full ring-2 ring-white" />
                </span>
                {mode === 'signup' ? 'Brand Self-Serve' : 'Brand Workspace'}
              </span>
              <h1 className="mt-5 text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.1] text-[#1C1B18]">
                {mode === 'signup'
                  ? 'Launch your QR review desk in 60 seconds'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : 'Welcome back'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#6B675E] leading-relaxed">
                Sign in with Google or your business email to unlock your custom review link, branded QR standee studio, keyword AI drafts, and private WhatsApp feedback care.
              </p>

              <ul className="mt-7 space-y-3 text-sm text-[#1C1B18]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5DE4B] text-[#1C1B18]">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                  <span>Private store dashboard isolated strictly to your brand</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5DE4B] text-[#1C1B18]">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                  <span>1 store review link + full-art logo QR Standee Studio</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5DE4B] text-[#1C1B18]">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                  <span>Live scan, AI draft, Google copy &amp; WhatsApp analytics</span>
                </li>
              </ul>
            </div>

            <p className="hidden lg:block text-xs text-[#6B675E] mt-8">
              Protected by Supabase Auth (Google OAuth PKCE &amp; encrypted HttpOnly sessions).
            </p>
          </section>

          {/* Right Form Panel */}
          <section className="lg:col-span-7 bg-white p-7 sm:p-10 xl:p-12 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto">
              {!authConfigured && (
                <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <p className="font-semibold">Supabase Auth key required</p>
                  <p className="mt-1">
                    Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code className="font-mono">.env.local</code> and Vercel to activate Google and Email login.
                  </p>
                </div>
              )}

              {mode !== 'forgot' && (
                <div className="inline-flex rounded-lg border border-[#E7E4DA] bg-[#F4F2EA] p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`rounded-md px-5 py-1.5 text-sm font-semibold transition-all ${
                      mode === 'login'
                        ? 'bg-white text-[#1C1B18] shadow-xs'
                        : 'text-[#6B675E] hover:text-[#1C1B18]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`rounded-md px-5 py-1.5 text-sm font-semibold transition-all ${
                      mode === 'signup'
                        ? 'bg-white text-[#1C1B18] shadow-xs'
                        : 'text-[#6B675E] hover:text-[#1C1B18]'
                    }`}
                  >
                    Create brand account
                  </button>
                </div>
              )}

              <h2 className="text-xl font-extrabold tracking-tight text-[#1C1B18]">
                {mode === 'signup'
                  ? 'Create your brand account'
                  : mode === 'forgot'
                    ? 'Forgot your password?'
                    : 'Sign in to your dashboard'}
              </h2>
              <p className="mt-1 text-sm text-[#6B675E]">
                {mode === 'forgot'
                  ? 'Enter your email and we will send you a password reset link.'
                  : 'Continue with Gmail or register directly with your business email.'}
              </p>

              {mode !== 'forgot' && (
                <>
                  <a
                    href="/api/auth/google"
                    aria-disabled={!authConfigured}
                    onClick={(e) => {
                      if (!authConfigured) {
                        e.preventDefault();
                        setError(ERROR_MESSAGES.auth_not_configured);
                      }
                    }}
                    className="mt-5 w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-3 text-sm font-semibold text-[#1C1B18] transition-colors"
                  >
                    <GoogleIcon className="w-4 h-4 shrink-0" />
                    <span>
                      {mode === 'signup' ? 'Continue with Google (Gmail)' : 'Sign in with Google (Gmail)'}
                    </span>
                  </a>

                  <div className="my-5 flex items-center gap-3 text-xs text-[#6B675E]">
                    <span className="h-px flex-1 bg-[#E7E4DA]" />
                    <span>or with email</span>
                    <span className="h-px flex-1 bg-[#E7E4DA]" />
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="brand-name" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                          Brand / Company Name *
                        </label>
                        <input
                          id="brand-name"
                          type="text"
                          required
                          maxLength={120}
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          placeholder="Roast & Bean Cafe"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="full-name" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                          Your Name
                        </label>
                        <input
                          id="full-name"
                          type="text"
                          maxLength={100}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Aarav Sharma"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="brand-category" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                        Business Category (Brand Type) *
                      </label>
                      <select
                        id="brand-category"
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
                          placeholder="e.g. Pet Grooming Studio"
                          className={`mt-2 ${inputClass}`}
                        />
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="brand-city" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                          City / Location *
                        </label>
                        <input
                          id="brand-city"
                          type="text"
                          required
                          maxLength={80}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Nagpur"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="brand-country" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                          Country
                        </label>
                        <input
                          id="brand-country"
                          type="text"
                          maxLength={80}
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          placeholder="India"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-[#1C1B18] mb-1.5">
                    Work or Personal Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-[#1C1B18]">
                        Password *
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-semibold text-[#6B675E] hover:text-[#1C1B18] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={mode === 'signup' ? 8 : 1}
                        maxLength={72}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                        className={`${inputClass} pl-10 pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute inset-y-0 right-0 flex items-center justify-center px-3.5 text-[#6B675E] hover:text-[#1C1B18]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {infoMessage && (
                  <div className="rounded-xl bg-[#FBF4C4] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#1C1B18]">
                    {infoMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !authConfigured}
                  className={`w-full px-6 py-3.5 text-sm ${darkButton}`}
                >
                  <span>
                    {isSubmitting
                      ? 'Please wait...'
                      : mode === 'signup'
                        ? 'Create brand account'
                        : mode === 'forgot'
                          ? 'Send reset link'
                          : 'Sign in'}
                  </span>
                  {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                </button>

                {mode === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="w-full text-center text-xs font-semibold text-[#6B675E] hover:text-[#1C1B18]"
                  >
                    Back to sign in
                  </button>
                )}
              </form>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
