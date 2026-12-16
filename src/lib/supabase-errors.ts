/**
 * Detect whether a Next.js internal control-flow exception (redirect / notFound)
 * is being thrown so catch blocks never swallow navigation signals.
 */
export function isNextControlFlowError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('digest' in error)) {
    return false;
  }
  const digest = String((error as { digest?: unknown }).digest ?? '');
  return digest.startsWith('NEXT_REDIRECT') || digest.startsWith('NEXT_NOT_FOUND');
}

export function isSchemaMigrationMissingError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    msg.includes('public.profiles') ||
    msg.includes('public.payments') ||
    msg.includes('relation "profiles"') ||
    msg.includes('relation "payments"') ||
    msg.includes('owner_id') ||
    msg.includes('plan_status') ||
    msg.includes('schema cache') ||
    msg.includes('42p01') ||
    msg.includes('42703')
  );
}

export function isSupabaseConfigError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    msg.includes('invalid api key') ||
    msg.includes('missing supabase_url') ||
    msg.includes('missing supabase_service_role_key') ||
    msg.includes('invalid jwt') ||
    msg.includes('jwserror')
  );
}
