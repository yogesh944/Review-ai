import { redirect } from 'next/navigation';
import OnboardingClient from '@/components/OnboardingClient';
import { SetupErrorFallback } from '@/components/SetupStatusPage';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { isNextControlFlowError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('OnboardingPage auth/profile bootstrap failed:', error);
    return <SetupErrorFallback error={error} badge="Onboarding" />;
  }

  if (!session) {
    redirect('/login');
  }

  if (session.profile.onboarding_completed) {
    if (session.isSuperAdmin) {
      redirect('/super-admin');
    }
    if (!session.planState.hasAccess) {
      redirect('/billing');
    }
    redirect('/admin');
  }

  return <OnboardingClient profile={session.profile} />;
}
