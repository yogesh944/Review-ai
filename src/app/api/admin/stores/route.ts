import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { DEFAULT_BRAND_MONTHLY_QUOTA, MAX_STORES_PER_ACCOUNT } from '@/lib/constants';
import {
  countStoresForOwner,
  getAdminDashboardSnapshotForOwner,
  listStoresWithStatsForOwner,
} from '@/lib/stores';
import { getSupabaseAdmin } from '@/lib/supabase';
import { brandStoreFormSchema } from '@/lib/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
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
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  const { user } = auth.context;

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
    const existingCount = await countStoresForOwner(user.id);
    if (existingCount >= MAX_STORES_PER_ACCOUNT) {
      return NextResponse.json(
        { error: 'Your account already has a store. One account allows only 1 store.' },
        { status: 409 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('stores')
      .insert({
        ...parsed.data,
        owner_id: user.id,
        monthly_quota: DEFAULT_BRAND_MONTHLY_QUOTA,
      })
      .select('*')
      .single();

    if (error) {
      const errText = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
      if (error.code === '23505') {
        if (errText.includes('one_store_per_owner') || errText.includes('limited to 1 store')) {
          return NextResponse.json(
            { error: 'Your account already has a store. One account allows only 1 store.' },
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
