const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 10;

// NOTE: In-memory Map for MVP rate limiting (10 req / IP / 10 min).
// Swap this for Upstash Redis (@upstash/ratelimit + @upstash/redis) in multi-instance Vercel production.
const ipHits = new Map<string, number[]>();

let lastCleanupAt = 0;

function cleanupStaleEntries(now: number): void {
  if (now - lastCleanupAt < WINDOW_MS) return;
  lastCleanupAt = now;
  const cutoff = now - WINDOW_MS;
  for (const [ip, timestamps] of ipHits.entries()) {
    const valid = timestamps.filter((ts) => ts > cutoff);
    if (valid.length === 0) {
      ipHits.delete(ip);
    } else {
      ipHits.set(ip, valid);
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkSuggestRateLimit(ip: string, now = Date.now()): RateLimitResult {
  cleanupStaleEntries(now);
  const cutoff = now - WINDOW_MS;
  const existing = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = existing[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    ipHits.set(ip, existing);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(now);
  ipHits.set(ip, existing);
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_WINDOW - existing.length,
    retryAfterSeconds: 0,
  };
}

export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}
