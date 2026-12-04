import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { brandStoreFormSchema } from '@/lib/validation';

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const { user } = auth.context;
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

  const parsed = brandStoreFormSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid store fields.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('stores')
      .update(parsed.data)
      .eq('id', id)
      .eq('owner_id', user.id)
      .select('*')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'A store with this slug already exists. Please choose another slug.' },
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
    console.error('PATCH /api/admin/stores/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to update store.' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const { user } = auth.context;
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid store ID.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('stores')
      .delete()
      .eq('id', id)
      .eq('owner_id', user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/stores/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to delete store.' }, { status: 500 });
  }
}
