'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Invalid password.');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh w-full flex flex-col bg-white text-[#141413]">
      <header className="w-full border-b border-stone-200 bg-white px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base">
          <span className="w-3.5 h-3.5 bg-[#FACC15] border border-[#141413] inline-block" aria-hidden="true" />
          <span>ReviewHelper</span>
        </Link>
        <Link href="/" className="text-sm text-stone-600 hover:text-[#141413]">
          Back to home
        </Link>
      </header>

      <main className="flex-1 flex flex-col lg:grid lg:grid-cols-12">
        {/* Left Yellow Info Band */}
        <section className="lg:col-span-5 bg-[#FEFCE8] border-b lg:border-b-0 lg:border-r border-stone-200 px-5 sm:px-8 lg:px-12 py-10 lg:py-16 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-stone-600">
              Admin Access
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
              Store &amp; QR management
            </h1>
            <p className="mt-3 text-sm sm:text-base text-stone-600 max-w-md leading-relaxed">
              Sign in with your administrator password to add stores, download counter QR codes, and view 30-day scan activity.
            </p>
          </div>
          <p className="hidden lg:block text-xs text-stone-500">
            Session stays active for 7 days on this browser.
          </p>
        </section>

        {/* Right Form Panel */}
        <section className="flex-1 lg:col-span-7 bg-white px-5 sm:px-8 lg:px-12 py-10 lg:py-16 flex flex-col justify-center">
          <div className="w-full max-w-md">
            <h2 className="text-xl font-semibold text-[#141413]">Sign in</h2>
            <p className="mt-1 text-sm text-stone-600">
              Enter the password configured in <code className="font-mono text-xs">ADMIN_PASSWORD</code>.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-password" className="block text-sm font-medium text-[#141413] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-stone-300 bg-white pl-3.5 pr-11 py-2.5 text-base text-[#141413] focus:outline-none focus:border-[#141413] focus:ring-2 focus:ring-[#FACC15]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-stone-500 hover:text-[#141413] focus:outline-none focus-visible:text-[#141413]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-300 px-3.5 py-2.5 text-sm text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-[#FACC15] hover:bg-[#FDE047] border border-[#141413] px-4 py-3 text-sm font-semibold text-[#141413] disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
