import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { getAdminDashboardSnapshot, listStoresWithStats } from '@/lib/stores';
import { getSupabaseAdmin } from '@/lib/supabase';
import { storeFormSchema } from '@/lib/validation';

export async function GET(request: Request) {
  if (!(await verifyAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    if (url.searchParams.get('includeEvents') === '1') {
      const snapshot = await getAdminDashboardSnapshot();
      return NextResponse.json(snapshot);
    }

    const stores = await listStoresWithStats();
    return NextResponse.json({ stores });
  } catch (error) {
    console.error('GET /api/admin/stores failed:', error);
    return NextResponse.json({ error: 'Failed to load stores.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await verifyAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const parsed = storeFormSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid store fields.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('stores')
      .insert(parsed.data)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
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
