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
            className="inline-flex items-center justify-center rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-5 py-2 text-sm font-semibold text-white transition-colors"
          >
            Try again
          </button>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-sm font-semibold text-[#1C1B18] transition-colors"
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
