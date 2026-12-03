import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { ADMIN_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { getAdminDashboardSnapshot } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!(await verifySessionToken(sessionToken))) {
    redirect('/admin/login');
  }

  try {
    const { stores, events } = await getAdminDashboardSnapshot();
    return <AdminDashboardClient initialStores={stores} initialEvents={events} />;
  } catch (error) {
    console.error('AdminDashboardPage failed:', error);
    return (
      <div className="min-h-dvh w-full flex flex-col bg-[#FAFAFA] text-[#1F2937]">
        <header className="w-full border-b border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 h-16 flex items-center">
          <div className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base text-[#1F2937]">
            <span className="w-3.5 h-3.5 rounded-sm bg-[#4A6FDC] inline-block" aria-hidden="true" />
            <span>ReviewHelper Admin</span>
          </div>
        </header>
        <main className="flex-1 px-5 sm:px-8 lg:px-12 py-12 bg-[#FAFAFA]">
          <div className="max-w-2xl rounded-lg bg-[#FFFFFF] border border-[#ECEEF2] p-6 sm:p-8">
            <h1 className="text-xl font-semibold text-[#1F2937]">Database connection needed</h1>
            <p className="mt-2 text-sm text-[#6B7280]">
              Unable to connect to Supabase. Check server logs for details.
            </p>
            <p className="mt-3 text-xs text-[#6B7280]">
              Verify <code className="font-mono">SUPABASE_URL</code>,{' '}
              <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, and that{' '}
              <code className="font-mono">supabase/schema.sql</code> has been applied.
            </p>
          </div>
        </main>
      </div>
    );
  }
}
