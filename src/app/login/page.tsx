import AuthCard from '@/components/AuthCard';
import { isSupabaseAuthConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthCard
      initialMode="login"
      authConfigured={isSupabaseAuthConfigured()}
      initialErrorCode={params.error ?? null}
    />
  );
}
