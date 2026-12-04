import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ReviewBizLogo } from '@/components/ReviewBizLogo';
import SuperAdminClient from '@/components/SuperAdminClient';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { getSuperAdminSnapshot, isSchemaMigrationMissingError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isSchemaMigrationMissingError(error)) {
      redirect('/admin');
    }
    throw error;
  }

  if (!session) {
    redirect('/login');
  }

  if (!session.isSuperAdmin) {
    redirect('/admin');
  }

  try {
    const snapshot = await getSuperAdminSnapshot();
    return (
      <SuperAdminClient
        initialSnapshot={snapshot}
        currentAdminEmail={session.profile.email}
      />
    );
  } catch (error) {
    console.error('SuperAdminPage failed:', error);
    return (
      <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[520px]">
          <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        </div>
        <header className="sticky top-3 z-40 px-3 sm:px-6">
          <nav className="mx-auto flex h-16 max-w-5xl items-center gap-3 rounded-full border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)] px-3.5">
            <Link href="/" aria-label="ReviewBiz home" className="inline-flex items-center">
              <ReviewBizLogo size="md" />
            </Link>
            <span className="font-bold text-sm text-[#0F172A]">Super-Admin</span>
          </nav>
        </header>
        <main className="relative flex-1 flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-2xl rounded-3xl border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] p-7 sm:p-9">
            <h1 className="text-xl font-bold text-[#0F172A]">Database migration needed</h1>
            <p className="mt-2 text-sm text-[#475569]">
              Apply <code className="font-mono">supabase/schema.sql</code> in Supabase SQL Editor to enable multi-tenant profiles and platform analytics.
            </p>
          </div>
        </main>
      </div>
    );
  }
}
