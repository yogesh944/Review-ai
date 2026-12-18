import { redirect } from 'next/navigation';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { SetupErrorFallback } from '@/components/SetupStatusPage';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { getAdminDashboardSnapshotForOwner, isNextControlFlowError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('AdminDashboardPage auth/profile bootstrap failed:', error);
    return <SetupErrorFallback error={error} />;
  }

  if (!session) {
    redirect('/login');
  }

  if (!session.profile.onboarding_completed) {
    redirect('/onboarding');
  }

  if (!session.planState.hasAccess) {
    redirect('/billing');
  }

  try {
    const { stores, events } = await getAdminDashboardSnapshotForOwner(session.user.id);
    return (
      <AdminDashboardClient
        initialStores={stores}
        initialEvents={events}
        profile={session.profile}
        isSuperAdmin={session.isSuperAdmin}
        planState={session.planState}
        entitlements={session.entitlements}
      />
    );
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('AdminDashboardPage failed:', error);
    return <SetupErrorFallback error={error} />;
  }
}
