import dns from 'node:dns/promises';
import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { detectImageMimeFromBytes, isPrivateOrReservedIp } from '@/lib/image-sniffer';

export const runtime = 'nodejs';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  return isPrivateOrReservedIp(host);
}

async function resolvesToSafePublicIp(hostname: string): Promise<boolean> {
  const clean = hostname.replace(/^\[|\]$/g, '');
  if (isPrivateOrReservedIp(clean)) return false;

  try {
    const records = await dns.lookup(clean, { all: true, verbatim: true });
    if (!records || records.length === 0) return false;
    return records.every((rec) => !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  if (!(await verifyAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url')?.trim() ?? '';

  if (!rawUrl || rawUrl.length > 500) {
    return NextResponse.json({ error: 'Invalid logo URL.' }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid logo URL.' }, { status: 400 });
  }

  if (target.protocol !== 'https:' && target.protocol !== 'http:') {
    return NextResponse.json({ error: 'Unsupported protocol.' }, { status: 400 });
  }

  if (target.username || target.password) {
    return NextResponse.json({ error: 'Invalid logo URL.' }, { status: 400 });
  }

  if (isBlockedHostname(target.hostname) || !(await resolvesToSafePublicIp(target.hostname))) {
    return NextResponse.json({ error: 'Blocked host.' }, { status: 400 });
  }

  try {
    const upstream = await fetch(target.toString(), {
      signal: AbortSignal.timeout(5000),
      redirect: 'manual',
      headers: { Accept: 'image/png,image/jpeg,image/webp,image/gif,image/x-icon' },
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      return NextResponse.json({ error: 'Redirects are not allowed for logo URLs.' }, { status: 400 });
    }

    if (!upstream.ok) {
      return NextResponse.json({ error: 'Could not load logo image.' }, { status: 502 });
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Logo image exceeds 2 MB limit.' }, { status: 413 });
    }

    const bytes = new Uint8Array(buffer);
    const detectedMime = detectImageMimeFromBytes(bytes);
    if (!detectedMime) {
      return NextResponse.json(
        { error: 'URL did not return a valid raster image (PNG, JPEG, GIF, WebP, or ICO).' },
        { status: 415 }
      );
    }

    return new Response(buffer, {
      headers: {
        'Content-Type': detectedMime,
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch logo image.' }, { status: 502 });
  }
}
