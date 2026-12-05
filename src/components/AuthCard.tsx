'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';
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

const glass =
  'border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)]';

const inputClass =
  'w-full rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35';

const darkPillButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold shadow-lg shadow-[#0F172A]/20 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.225 1.15-3.25 0-6-2.19-6.985-5.14H1.01v3.15C3.02 21.14 7.185 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.015 14a7.17 7.17 0 0 1 0-4.58V6.27H1.01a11.98 11.98 0 0 0 0 10.88l4.005-3.15Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.605 1.8l3.45-3.45C17.95 1.19 15.2 0 12 0 7.185 0 3.02 2.86 1.01 6.27l4.005 3.15C6 6.94 8.75 4.75 12 4.75Z"
      />
    </svg>
  );
}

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
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      {/* Sunshine Yellow Ambient Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[760px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-36 top-44 h-[420px] w-[420px] rounded-full bg-[#EDD600]/35 blur-[110px]" />
        <div className="absolute -right-36 top-28 h-[420px] w-[420px] rounded-full bg-[#FDE68A]/55 blur-[110px]" />
      </div>

      {/* Floating Glass Navbar */}
      <header className="sticky top-3 z-50 px-3 sm:px-6">
        <nav className={`${glass} mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full pl-3 sm:pl-3.5 pr-3`}>
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          <Link
            href="/"
            className="rounded-full bg-white/85 hover:bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            Back to home
          </Link>
        </nav>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <div className="w-full max-w-5xl rounded-[2rem] border border-white/85 bg-white/80 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] overflow-hidden grid lg:grid-cols-12">
          {/* Left Yellow Showcase Panel */}
          <section className="lg:col-span-5 bg-gradient-to-br from-[#FFF7B8]/95 via-[#FFFBEB]/95 to-[#FEF3C7]/90 border-b lg:border-b-0 lg:border-r border-[#EFE6B0] p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-[#EFE6B0] px-3.5 py-1 text-xs font-semibold text-[#854D0E]">
                <Sparkles className="w-3.5 h-3.5 text-[#A16207]" />
                {mode === 'signup' ? 'Brand Self-Serve' : 'Brand Workspace'}
              </span>
              <h1 className="mt-5 text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#0F172A]">
                {mode === 'signup'
                  ? 'Launch your QR review desk in 60 seconds'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : 'Welcome back'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
                Sign in with Google or your business email to unlock your custom review link, branded QR standee studio, keyword AI drafts, and private WhatsApp feedback care.
              </p>

              <ul className="mt-7 space-y-3 text-sm text-[#0F172A]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EDD600] text-[#0F172A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span>Private store dashboard isolated strictly to your brand</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EDD600] text-[#0F172A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span>1 store review link + full-art logo QR Standee Studio</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EDD600] text-[#0F172A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span>Live scan, AI draft, Google copy &amp; WhatsApp analytics</span>
                </li>
              </ul>
            </div>

            <p className="hidden lg:block text-xs text-[#64748B] mt-8">
              Protected by Supabase Auth (Google OAuth PKCE &amp; encrypted HttpOnly sessions).
            </p>
          </section>

          {/* Right Form Panel */}
          <section className="lg:col-span-7 bg-white/95 p-7 sm:p-10 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto">
              {!authConfigured && (
                <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <p className="font-semibold">Supabase Auth key required</p>
                  <p className="mt-1">
                    Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code className="font-mono">.env.local</code> and Vercel to activate Google and Email login.
                  </p>
                </div>
              )}

              {mode !== 'forgot' && (
                <div className="inline-flex rounded-full border border-[#EFE6B0] bg-[#FFFBE6] p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`rounded-full px-5 py-1.5 text-sm font-semibold transition-all ${
                      mode === 'login'
                        ? 'bg-[#EDD600] text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`rounded-full px-5 py-1.5 text-sm font-semibold transition-all ${
                      mode === 'signup'
                        ? 'bg-[#EDD600] text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Create brand account
                  </button>
                </div>
              )}

              <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                {mode === 'signup'
                  ? 'Create your brand account'
                  : mode === 'forgot'
                    ? 'Forgot your password?'
                    : 'Sign in to your dashboard'}
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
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
                    className="mt-5 w-full inline-flex items-center justify-center gap-2.5 rounded-full border border-[#EFE6B0] bg-white hover:bg-[#FFFEF7] hover:border-[#EDD600] px-4 py-3 text-sm font-semibold text-[#0F172A] shadow-xs transition-all"
                  >
                    <GoogleIcon />
                    <span>
                      {mode === 'signup' ? 'Continue with Google (Gmail)' : 'Sign in with Google (Gmail)'}
                    </span>
                  </a>

                  <div className="my-5 flex items-center gap-3 text-xs text-[#64748B]">
                    <span className="h-px flex-1 bg-[#EFE6B0]" />
                    <span>or with email</span>
                    <span className="h-px flex-1 bg-[#EFE6B0]" />
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="brand-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                        <label htmlFor="full-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                      <label htmlFor="brand-category" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                        <label htmlFor="brand-city" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                        <label htmlFor="brand-country" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Work or Personal Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-[#0F172A]">
                        Password *
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-semibold text-[#854D0E] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="absolute inset-y-0 right-0 flex items-center justify-center px-3.5 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {infoMessage && (
                  <div className="rounded-2xl bg-[#FEF9C3] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#0F172A]">
                    {infoMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !authConfigured}
                  className={`w-full px-6 py-3.5 text-sm ${darkPillButton}`}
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
                    className="w-full text-center text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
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
