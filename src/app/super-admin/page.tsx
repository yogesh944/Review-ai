import { redirect } from 'next/navigation';
import { SetupErrorFallback } from '@/components/SetupStatusPage';
import SuperAdminClient from '@/components/SuperAdminClient';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { getSuperAdminSnapshot, isNextControlFlowError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('SuperAdminPage auth/profile bootstrap failed:', error);
    return <SetupErrorFallback error={error} badge="Super-Admin" />;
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
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('SuperAdminPage failed:', error);
    return <SetupErrorFallback error={error} badge="Super-Admin" />;
  }
}
