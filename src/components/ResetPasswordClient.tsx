'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { BizReviewsLogo } from '@/components/BizReviewsLogo';

const glass =
  'border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)]';

const inputClass =
  'w-full rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35';

export default function ResetPasswordClient({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not update password.');
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/admin');
        router.refresh();
      }, 1000);
    } catch {
      setError('Network error while updating password.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[680px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-32 top-44 h-[360px] w-[360px] rounded-full bg-[#EDD600]/35 blur-[100px]" />
        <div className="absolute -right-32 top-36 h-[360px] w-[360px] rounded-full bg-[#FDE68A]/55 blur-[100px]" />
      </div>

      <header className="sticky top-3 z-50 px-3 sm:px-6">
        <nav className={`${glass} mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full pl-3 sm:pl-3.5 pr-4`}>
          <Link href="/" aria-label="BizReviews home" className="inline-flex items-center">
            <BizReviewsLogo size="md" />
          </Link>
          <span className="text-xs font-mono text-[#475569]">{email}</span>
        </nav>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md rounded-[2rem] border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] p-7 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Set a new password</h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Choose a strong password of at least 8 characters for <span className="font-mono text-xs">{email}</span>.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} pl-10 pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#64748B] hover:text-[#0F172A]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-xs font-semibold text-[#0F172A] mb-1">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-2xl bg-[#FEF9C3] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#0F172A]">
                Password updated! Redirecting to dashboard...
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving || success}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0F172A]/20 transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              <span>{isSaving ? 'Updating...' : 'Update password'}</span>
              {!isSaving && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
