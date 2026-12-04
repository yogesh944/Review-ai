import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { superAdminStoreUpdateSchema } from '@/lib/validation';

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid store ID.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = superAdminStoreUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid update payload.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const updates: { monthly_quota?: number; owner_id?: string | null } = {};

    if (parsed.data.monthly_quota !== undefined) {
      updates.monthly_quota = parsed.data.monthly_quota;
    }

    if (parsed.data.owner_id !== undefined) {
      if (parsed.data.owner_id !== null) {
        const { data: targetUser, error: userErr } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', parsed.data.owner_id)
          .maybeSingle();

        if (userErr) throw new Error(userErr.message);
        if (!targetUser) {
          return NextResponse.json({ error: 'Target brand account not found.' }, { status: 404 });
        }
      }
      updates.owner_id = parsed.data.owner_id;
    }

    const { data, error } = await supabase
      .from('stores')
      .update(updates)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Target brand account already owns a store (max 1 store per account).' },
          { status: 409 }
        );
      }
      throw new Error(error.message);
    }

    if (!data) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    return NextResponse.json({ store: data });
  } catch (error) {
    console.error('PATCH /api/super-admin/stores/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to update store.' }, { status: 500 });
  }
}
