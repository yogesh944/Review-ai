'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SetupSignOutButton() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={signingOut}
      className="inline-flex items-center justify-center rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-sm font-semibold text-[#1C1B18] transition-colors disabled:opacity-50"
    >
      {signingOut ? 'Signing out...' : 'Sign out'}
    </button>
  );
}
