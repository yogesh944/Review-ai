import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth';
import { getSuperAdminBrandDetail } from '@/lib/stores';

export const dynamic = 'force-dynamic';

const uuidSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid brand profile ID.' }, { status: 400 });
  }

  try {
    const detail = await getSuperAdminBrandDetail(id);
    if (!detail) {
      return NextResponse.json({ error: 'Brand profile not found.' }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    console.error('GET /api/super-admin/brands/[id] failed:', error);
    return NextResponse.json({ error: 'Failed to load brand profile details.' }, { status: 500 });
  }
}
