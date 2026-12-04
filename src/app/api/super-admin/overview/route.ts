import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/auth';
import { getSuperAdminSnapshot } from '@/lib/stores';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const snapshot = await getSuperAdminSnapshot();
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error('GET /api/super-admin/overview failed:', error);
    return NextResponse.json({ error: 'Failed to load platform analytics.' }, { status: 500 });
  }
}
