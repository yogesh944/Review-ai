import { NextResponse } from 'next/server';
import { requirePaidBrand } from '@/lib/auth';
import {
  countStoresForOwner,
  getAdminDashboardSnapshotForOwner,
  listStoresWithStatsForOwner,
} from '@/lib/stores';
import { getSupabaseAdmin } from '@/lib/supabase';
import { brandStoreFormSchema } from '@/lib/validation';

export async function GET(request: Request) {
  const auth = await requirePaidBrand(request);
  if (!auth.ok) return auth.response;

  const { user } = auth.context;

  try {
    const url = new URL(request.url);
    if (url.searchParams.get('includeEvents') === '1') {
      const snapshot = await getAdminDashboardSnapshotForOwner(user.id);
      return NextResponse.json(snapshot);
    }

    const stores = await listStoresWithStatsForOwner(user.id);
    return NextResponse.json({ stores });
  } catch (error) {
    console.error('GET /api/admin/stores failed:', error);
    return NextResponse.json({ error: 'Failed to load stores.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requirePaidBrand(request);
  if (!auth.ok) return auth.response;

  const { user, entitlements } = auth.context;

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

  if (!entitlements.whatsappCareEnabled && parsed.data.whatsapp_number) {
    return NextResponse.json(
      { error: 'Private WhatsApp 1–3★ Care unlocks on Gold & Platinum memberships.' },
      { status: 403 }
    );
  }

  if (!entitlements.customQrBrandingEnabled && parsed.data.logo_url) {
    return NextResponse.json(
      { error: 'Custom store logo URLs unlock on Gold & Platinum memberships.' },
      { status: 403 }
    );
  }

  try {
    const existingCount = await countStoresForOwner(user.id);
    if (existingCount >= entitlements.maxStores) {
      return NextResponse.json(
        {
          error:
            entitlements.maxStores === 1
              ? 'Silver & Gold memberships allow 1 store. Upgrade to Platinum in Billing to add up to 5 stores.'
              : `Your Platinum membership supports up to ${entitlements.maxStores} stores.`,
        },
        { status: entitlements.maxStores === 1 ? 403 : 409 }
      );
    }

    const supabase = getSupabaseAdmin();
    const storePayload = {
      ...parsed.data,
      whatsapp_number: entitlements.whatsappCareEnabled ? parsed.data.whatsapp_number : null,
      logo_url: entitlements.customQrBrandingEnabled ? parsed.data.logo_url : null,
      accent_color: entitlements.customQrBrandingEnabled ? parsed.data.accent_color : '#EDD600',
      owner_id: user.id,
      monthly_quota: entitlements.monthlyQuota,
    };

    const { data, error } = await supabase
      .from('stores')
      .insert(storePayload)
      .select('*')
      .single();

    if (error) {
      const errText = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
      if (error.code === '23505') {
        if (errText.includes('one_store_per_owner') || errText.includes('limited to')) {
          return NextResponse.json(
            {
              error:
                entitlements.maxStores === 1
                  ? 'Silver & Gold memberships allow 1 store. Upgrade to Platinum in Billing to add up to 5 stores.'
                  : `Your account is limited to ${entitlements.maxStores} stores.`,
            },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: 'A store with this slug already exists. Please choose another slug.' },
          { status: 409 }
        );
      }
      throw new Error(error.message);
    }

    return NextResponse.json({ store: data }, { status: 201 });
  } catch (error) {
    console.error('POST /api/admin/stores failed:', error);
    return NextResponse.json({ error: 'Failed to create store.' }, { status: 500 });
  }
}
