import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ReviewBizLogo } from '@/components/ReviewBizLogo';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { getAdminDashboardSnapshotForOwner, isSchemaMigrationMissingError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

function SetupMessageCard({
  title,
  body,
}: {
  title: string;
  body: React.ReactNode;
}) {
  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[520px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
      </div>
      <header className="sticky top-3 z-40 px-3 sm:px-6">
        <nav className="mx-auto flex h-16 max-w-5xl items-center rounded-full border border-white/75 bg-white/70 backdrop-blur-xl shadow-[0_18px_50px_-22px_rgba(133,108,0,0.28)] px-3.5">
          <Link href="/" aria-label="ReviewBiz home" className="inline-flex items-center">
            <ReviewBizLogo size="md" />
          </Link>
        </nav>
      </header>
      <main className="relative flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-2xl rounded-3xl border border-white/85 bg-white/85 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(133,108,0,0.28)] p-7 sm:p-9">
          <h1 className="text-xl font-bold text-[#0F172A]">{title}</h1>
          <div className="mt-2.5 text-sm text-[#475569] leading-relaxed">{body}</div>
        </div>
      </main>
    </div>
  );
}

export default async function AdminDashboardPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isSchemaMigrationMissingError(error)) {
      return (
        <SetupMessageCard
          title="Database migration needed"
          body={
            <>
              Run the updated <code className="font-mono">supabase/schema.sql</code> in your Supabase SQL Editor to create the <code className="font-mono">public.profiles</code> table and multi-tenant <code className="font-mono">owner_id</code> columns.
            </>
          }
        />
      );
    }
    throw error;
  }

  if (!session) {
    redirect('/login');
  }

  if (!session.profile.onboarding_completed) {
    redirect('/onboarding');
  }

  try {
    const { stores, events } = await getAdminDashboardSnapshotForOwner(session.user.id);
    return (
      <AdminDashboardClient
        initialStores={stores}
        initialEvents={events}
        profile={session.profile}
        isSuperAdmin={session.isSuperAdmin}
      />
    );
  } catch (error) {
    console.error('AdminDashboardPage failed:', error);
    return (
      <SetupMessageCard
        title="Database connection needed"
        body={
          <>
            Unable to connect to Supabase. Verify <code className="font-mono">SUPABASE_URL</code>,{' '}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, and that{' '}
            <code className="font-mono">supabase/schema.sql</code> has been applied.
          </>
        }
      />
    );
  }
}
