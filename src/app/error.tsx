'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import BrandCardShell from '@/components/BrandCardShell';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error boundary caught error:', error?.digest ?? error?.message);
  }, [error]);

  return (
    <BrandCardShell
      title="Something went wrong"
      actions={
        <>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            Try again
          </button>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full border border-[#E2D99B] bg-white hover:bg-[#FEFCE8] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors"
          >
            Back to Sign in
          </Link>
        </>
      }
    >
      An unexpected error interrupted loading this page. Please try again or return to the login
      screen.
    </BrandCardShell>
  );
}
