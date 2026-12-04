import AuthCard from '@/components/AuthCard';
import { isSupabaseAuthConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthCard
      initialMode="signup"
      authConfigured={isSupabaseAuthConfigured()}
      initialErrorCode={params.error ?? null}
    />
  );
}
