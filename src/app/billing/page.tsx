import { redirect } from 'next/navigation';
import BillingCheckoutClient from '@/components/BillingCheckoutClient';
import { SetupErrorFallback } from '@/components/SetupStatusPage';
import { getAuthenticatedSessionContext } from '@/lib/auth';
import {
  isRazorpayConfigured,
  listPaymentsForUser,
  reconcilePendingPaymentsForUser,
} from '@/lib/razorpay';
import { isNextControlFlowError } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  let session = null;
  try {
    session = await getAuthenticatedSessionContext();
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('BillingPage auth/profile bootstrap failed:', error);
    return <SetupErrorFallback error={error} badge="Billing" />;
  }

  if (!session) {
    redirect('/login');
  }

  if (!session.profile.onboarding_completed && !session.isSuperAdmin) {
    redirect('/onboarding');
  }

  try {
    let activeProfile = session.profile;
    let activePlanState = session.planState;

    if (!activePlanState.hasAccess && isRazorpayConfigured()) {
      const syncResult = await reconcilePendingPaymentsForUser(session.user.id).catch(() => ({
        unlockedCount: 0,
        checkedCount: 0,
      }));
      if (syncResult.checkedCount > 0) {
        const refreshed = await getAuthenticatedSessionContext();
        if (refreshed) {
          activeProfile = refreshed.profile;
          activePlanState = refreshed.planState;
        }
      }
    }

    const payments = await listPaymentsForUser(session.user.id, 15);
    return (
      <BillingCheckoutClient
        profile={activeProfile}
        planState={activePlanState}
        payments={payments}
        razorpayConfigured={isRazorpayConfigured()}
        isSuperAdmin={session.isSuperAdmin}
      />
    );
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }
    console.error('BillingPage failed:', error);
    return <SetupErrorFallback error={error} badge="Billing" />;
  }
}
