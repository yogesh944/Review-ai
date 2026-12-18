import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePaidBrand } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { brandStoreFormSchema } from '@/lib/validation';

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePaidBrand(request);
  if (!auth.ok) return auth.response;

  const { user, entitlements } = auth.context;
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
    const { data: existingStore, error: existingErr } = await supabase
      .from('stores')
      .select('id, whatsapp_number, logo_url, accent_color')
      .eq('id', id)
      .eq('owner_id', user.id)
      .maybeSingle();

    if (existingErr) {
      throw new Error(existingErr.message);
    }
    if (!existingStore) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    if (
      !entitlements.whatsappCareEnabled &&
      parsed.data.whatsapp_number &&
      parsed.data.whatsapp_number !== existingStore.whatsapp_number
    ) {
      return NextResponse.json(
        { error: 'Private WhatsApp 1–3★ Care unlocks on Gold & Platinum memberships.' },
        { status: 403 }
      );
    }

    if (
      !entitlements.customQrBrandingEnabled &&
      parsed.data.logo_url &&
      parsed.data.logo_url !== existingStore.logo_url
    ) {
      return NextResponse.json(
        { error: 'Custom store logo URLs unlock on Gold & Platinum memberships.' },
        { status: 403 }
      );
    }

    const updatePayload = {
      ...parsed.data,
      whatsapp_number: entitlements.whatsappCareEnabled
        ? parsed.data.whatsapp_number
        : existingStore.whatsapp_number,
      logo_url: entitlements.customQrBrandingEnabled
        ? parsed.data.logo_url
        : existingStore.logo_url,
      accent_color: entitlements.customQrBrandingEnabled
        ? parsed.data.accent_color
        : existingStore.accent_color,
    };

    const { data, error } = await supabase
      .from('stores')
      .update(updatePayload)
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
  const auth = await requirePaidBrand(request);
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
