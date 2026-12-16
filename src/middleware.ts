import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isConfiguredSuperAdminEmail, isUserEmailVerified } from './lib/auth-utils';
import { AUTH_COOKIE_OPTIONS, getSupabasePublicConfig } from './lib/supabase-config';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/admin/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const config = getSupabasePublicConfig();
  let supabaseResponse = NextResponse.next({ request });

  let user: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
    app_metadata?: Record<string, unknown>;
  } | null = null;

  if (config) {
    const supabase = createServerClient(config.url, config.anonKey, {
      cookieOptions: AUTH_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          supabaseResponse = NextResponse.next({ request });

          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, {
              ...options,
              ...AUTH_COOKIE_OPTIONS,
            });
          }

          if (headers) {
            for (const [key, value] of Object.entries(headers)) {
              supabaseResponse.headers.set(key, value);
            }
          }
        },
      },
    });

    const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    user = data?.user ?? null;
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  if (isAuthPage) {
    if (user && !request.nextUrl.searchParams.has('error')) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return supabaseResponse;
  }

  const isProtectedApi =
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/super-admin') ||
    pathname === '/api/onboarding' ||
    pathname === '/api/auth/reset-password';

  if (!user) {
    if (isProtectedApi) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  const isSuperAdminRoute =
    pathname.startsWith('/super-admin') || pathname.startsWith('/api/super-admin');

  if (isSuperAdminRoute) {
    const allowed = isUserEmailVerified(user) && isConfiguredSuperAdminEmail(user.email);
    if (!allowed) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/admin', request.url));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/billing',
    '/onboarding',
    '/super-admin',
    '/super-admin/:path*',
    '/login',
    '/signup',
    '/reset-password',
    '/api/admin/:path*',
    '/api/billing/:path*',
    '/api/super-admin/:path*',
    '/api/onboarding',
    '/api/auth/reset-password',
  ],
};
