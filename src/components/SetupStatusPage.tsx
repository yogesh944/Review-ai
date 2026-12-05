import Link from 'next/link';
import BrandCardShell from '@/components/BrandCardShell';
import SetupSignOutButton from '@/components/SetupSignOutButton';
import { isSchemaMigrationMissingError, isSupabaseConfigError } from '@/lib/supabase-errors';

export default function SetupStatusPage({
  title,
  badge,
  body,
  showSignOut = false,
}: {
  title: string;
  badge?: string;
  body: React.ReactNode;
  showSignOut?: boolean;
}) {
  return (
    <BrandCardShell
      title={title}
      badge={badge}
      actions={
        <>
          <Link
            href="/admin"
            className="inline-flex items-center justify-center rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            Retry
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-[#E2D99B] bg-white hover:bg-[#FEFCE8] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors"
          >
            Home
          </Link>
          {showSignOut && <SetupSignOutButton />}
        </>
      }
    >
      {body}
    </BrandCardShell>
  );
}

export function SetupErrorFallback({
  error,
  badge,
}: {
  error: unknown;
  badge?: string;
}) {
  if (isSchemaMigrationMissingError(error)) {
    return (
      <SetupStatusPage
        title="Database migration needed"
        badge={badge}
        showSignOut
        body={
          <>
            Run the updated SQL schema in <code className="font-mono">supabase/schema.sql</code> inside
            your Supabase SQL Editor to create <code className="font-mono">public.profiles</code> and
            add <code className="font-mono">stores.owner_id</code>, then refresh this page.
          </>
        }
      />
    );
  }

  if (isSupabaseConfigError(error)) {
    return (
      <SetupStatusPage
        title="Supabase server key configuration error"
        badge={badge}
        showSignOut
        body={
          <>
            You are signed in, but the server could not verify your brand profile because Supabase
            rejected <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> or{' '}
            <code className="font-mono">SUPABASE_URL</code>. Check your Supabase{' '}
            <strong>Project Settings → API Keys</strong>, update{' '}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in Vercel Environment Variables
            without quotes or extra spaces, and redeploy.
          </>
        }
      />
    );
  }

  return (
    <SetupStatusPage
      title="Database connection needed"
      badge={badge}
      showSignOut
      body={
        <>
          Unable to connect to Supabase. Verify <code className="font-mono">SUPABASE_URL</code>,{' '}
          <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, and that{' '}
          <code className="font-mono">supabase/schema.sql</code> has been applied.
        </>
      }
    />
  );
}
