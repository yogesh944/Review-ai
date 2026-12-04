import { redirect } from 'next/navigation';
import ResetPasswordClient from '@/components/ResetPasswordClient';
import { createSupabaseServerClient, isSupabaseAuthConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage() {
  if (!isSupabaseAuthConfigured()) {
    redirect('/login');
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect('/login');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect('/login');
  }

  return <ResetPasswordClient email={user.email} />;
}
