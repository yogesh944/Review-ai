import AdminDashboardClient from '@/components/AdminDashboardClient';
import { getAdminDashboardSnapshot } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  try {
    const { stores, events } = await getAdminDashboardSnapshot();
    return <AdminDashboardClient initialStores={stores} initialEvents={events} />;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to connect to Supabase.';
    return (
      <div className="min-h-dvh w-full flex flex-col bg-white text-[#141413]">
        <header className="w-full border-b border-stone-200 px-5 sm:px-8 lg:px-12 h-16 flex items-center">
          <div className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-base">
            <span className="w-3.5 h-3.5 bg-[#FACC15] border border-[#141413] inline-block" aria-hidden="true" />
            <span>ReviewHelper Admin</span>
          </div>
        </header>
        <main className="flex-1 px-5 sm:px-8 lg:px-12 py-12 bg-[#FEFCE8]">
          <div className="max-w-2xl rounded-lg bg-white border border-[#141413] p-6 sm:p-8">
            <h1 className="text-xl font-semibold text-[#141413]">Database connection needed</h1>
            <p className="mt-2 text-sm text-stone-700">{message}</p>
            <p className="mt-3 text-xs text-stone-500">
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
