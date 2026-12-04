import { redirect } from 'next/navigation';
import OnboardingClient from '@/components/OnboardingClient';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import { isSchemaMigrationMissingError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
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

  if (session.profile.onboarding_completed) {
    redirect('/admin');
  }

  return <OnboardingClient profile={session.profile} />;
}
