import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import {
  AUTH_COOKIE_OPTIONS,
  getSupabasePublicConfig,
  isSupabaseAuthConfigured,
  normalizeEnvValue,
  type SupabasePublicConfig,
} from './supabase-config';

export { AUTH_COOKIE_OPTIONS, getSupabasePublicConfig, isSupabaseAuthConfigured };
export type { SupabasePublicConfig };

let cachedAdminClient: SupabaseClient | null = null;
let cachedAdminConfigKey: string | null = null;

export interface PendingCookie {
  name: string;
  value: string;
  options: (typeof AUTH_COOKIE_OPTIONS) & { maxAge?: number; domain?: string; expires?: Date };
}

/**
 * Server-only Supabase admin client using the service-role key.
 * Never import this module from a client component.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const url = normalizeEnvValue(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = normalizeEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  );

  if (!url) {
    throw new Error('Missing SUPABASE_URL environment variable.');
  }
  if (!serviceRoleKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable.');
  }

  const configKey = `${url}|${serviceRoleKey}`;
  if (cachedAdminClient && cachedAdminConfigKey === configKey) {
    return cachedAdminClient;
  }

  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  cachedAdminConfigKey = configKey;

  return cachedAdminClient;
}

/**
 * Server Component / Server Action Supabase SSR client bound to Next.js cookies().
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, {
              ...options,
              ...AUTH_COOKIE_OPTIONS,
            });
          }
        } catch {
          // Next.js forbids writing cookies during Server Component rendering;
          // src/middleware.ts handles session cookie refreshes ahead of renders.
        }
      },
    },
  });
}

export interface RouteCookieCollector {
  pendingCookies: PendingCookie[];
  responseHeaders: Record<string, string>;
  applyToResponse: <T extends Response>(response: T) => T;
}

/**
 * Route Handler Supabase SSR client that captures cookie writes and cache headers
 * so callers can apply them onto any JSON or redirect NextResponse.
 */
export async function createSupabaseRouteClient(): Promise<{
  supabase: SupabaseClient | null;
  cookiesJar: RouteCookieCollector;
}> {
  const cookieStore = await cookies();
  const pendingCookies: PendingCookie[] = [];
  const responseHeaders: Record<string, string> = {};

  function applyToResponse<T extends Response>(response: T): T {
    const anyResponse = response as T & {
      cookies?: {
        set: (name: string, value: string, options?: PendingCookie['options']) => void;
      };
    };

    if (anyResponse.cookies && typeof anyResponse.cookies.set === 'function') {
      for (const item of pendingCookies) {
        anyResponse.cookies.set(item.name, item.value, {
          ...item.options,
          ...AUTH_COOKIE_OPTIONS,
        });
      }
    }

    for (const [key, value] of Object.entries(responseHeaders)) {
      response.headers.set(key, value);
    }

    if (pendingCookies.length > 0) {
      response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate, max-age=0');
    }

    return response;
  }

  const cookiesJar: RouteCookieCollector = {
    pendingCookies,
    responseHeaders,
    applyToResponse,
  };

  const config = getSupabasePublicConfig();
  if (!config) {
    return { supabase: null, cookiesJar };
  }

  const supabase = createServerClient(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          const existingIndex = pendingCookies.findIndex((c) => c.name === name);
          const merged: PendingCookie = {
            name,
            value,
            options: {
              ...options,
              ...AUTH_COOKIE_OPTIONS,
            },
          };
          if (existingIndex >= 0) {
            pendingCookies[existingIndex] = merged;
          } else {
            pendingCookies.push(merged);
          }

          try {
            cookieStore.set(name, value, merged.options);
          } catch {
            // Will still be written directly to the outgoing NextResponse.
          }
        }

        if (headers) {
          for (const [k, v] of Object.entries(headers)) {
            responseHeaders[k] = v;
          }
        }
      },
    },
  });

  return { supabase, cookiesJar };
}
