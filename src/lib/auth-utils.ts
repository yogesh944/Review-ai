import type { BrandProfile } from './types';

const ALLOWED_REDIRECT_PREFIXES = [
  '/admin',
  '/billing',
  '/onboarding',
  '/super-admin',
  '/reset-password',
];

export function parseSuperAdminEmails(raw = process.env.SUPERADMIN_EMAILS ?? ''): Set<string> {
  const emails = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const clean = part.trim().toLowerCase();
    if (clean.includes('@') && clean.length <= 254) {
      emails.add(clean);
    }
  }
  return emails;
}

export function isConfiguredSuperAdminEmail(
  email: string | null | undefined,
  raw = process.env.SUPERADMIN_EMAILS ?? ''
): boolean {
  if (!email) return false;
  const allowlist = parseSuperAdminEmails(raw);
  if (allowlist.size === 0) return false;
  return allowlist.has(email.trim().toLowerCase());
}

export function isUserEmailVerified(
  user:
    | {
        email_confirmed_at?: string | null;
        confirmed_at?: string | null;
        app_metadata?: Record<string, unknown>;
      }
    | null
    | undefined
): boolean {
  if (!user) return false;
  if (user.email_confirmed_at || user.confirmed_at) return true;
  return user.app_metadata?.provider === 'google';
}

export function canAccessSuperAdmin(
  profile: Pick<BrandProfile, 'role' | 'email'> | null | undefined,
  emailVerified: boolean,
  superAdminEmailsRaw = process.env.SUPERADMIN_EMAILS ?? ''
): boolean {
  if (!profile || !emailVerified) return false;
  if (profile.role !== 'superadmin') return false;
  return isConfiguredSuperAdminEmail(profile.email, superAdminEmailsRaw);
}

/**
 * Prevents open redirects by strictly permitting only known internal path prefixes.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = '/admin'
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('@')) {
    return fallback;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'http://localhost');
  } catch {
    return fallback;
  }

  if (parsed.origin !== 'http://localhost') {
    return fallback;
  }

  const pathname = parsed.pathname;
  const isAllowed = ALLOWED_REDIRECT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!isAllowed) {
    return fallback;
  }

  return `${pathname}${parsed.search}`;
}

function getAllowedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const addHost = (raw: string | null | undefined) => {
    if (!raw) return;
    const first = raw.split(',')[0]?.trim().toLowerCase();
    if (first && !/[\s/@\\]/.test(first)) {
      hosts.add(first);
    }
  };

  addHost(request.headers.get('x-forwarded-host'));
  addHost(request.headers.get('host'));

  try {
    hosts.add(new URL(request.url).host.toLowerCase());
  } catch {
    // ignore malformed URL
  }

  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      hosts.add(new URL(configuredAppUrl).host.toLowerCase());
    } catch {
      // ignore invalid env value
    }
  }

  return hosts;
}

/**
 * Defense-in-depth CSRF check for state-changing requests.
 */
export function isSameOriginRequest(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const allowedHosts = getAllowedHosts(request);
  if (allowedHosts.size === 0) return false;

  const origin = request.headers.get('origin');
  if (origin !== null) {
    if (origin.trim().toLowerCase() === 'null' || origin.trim() === '') {
      return false;
    }
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer !== null && referer.trim() !== '') {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return allowedHosts.has(refererHost);
    } catch {
      return false;
    }
  }

  return true;
}

export function resolveSafeOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const u = new URL(configured);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return u.origin;
      }
    } catch {
      // fall through
    }
  }

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();
  const protoHeader = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();

  if (host && !/[\s/@\\]/.test(host)) {
    const proto =
      protoHeader === 'https' || protoHeader === 'http'
        ? protoHeader
        : host.startsWith('localhost') || host.startsWith('127.0.0.1')
          ? 'http'
          : 'https';
    try {
      return new URL(`${proto}://${host}`).origin;
    } catch {
      // fall through
    }
  }

  return new URL(request.url).origin;
}

/**
 * Protected JSON API paths that must return HTTP 401 instead of redirecting to /login.
 */
export function isProtectedApiPath(pathname: string): boolean {
  return (
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/billing' ||
    pathname.startsWith('/api/billing/') ||
    pathname === '/api/super-admin' ||
    pathname.startsWith('/api/super-admin/') ||
    pathname === '/api/onboarding' ||
    pathname === '/api/auth/reset-password'
  );
}
