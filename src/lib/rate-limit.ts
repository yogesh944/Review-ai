// NOTE: In-memory sliding window rate limiters per process/serverless instance.
// For strict multi-region enforcement at high scale on Vercel, back with Upstash Redis (@upstash/ratelimit).

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  private lastCleanupAt = 0;

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  private cleanup(now: number): void {
    if (now - this.lastCleanupAt < this.windowMs) return;
    this.lastCleanupAt = now;
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.hits.entries()) {
      const valid = timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, valid);
      }
    }
  }

  checkStatus(key: string, now = Date.now()): RateLimitResult {
    this.cleanup(now);
    const cutoff = now - this.windowMs;
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (existing.length >= this.maxRequests) {
      const oldest = existing[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, existing);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      remaining: this.maxRequests - existing.length,
      retryAfterSeconds: 0,
    };
  }

  consume(key: string, now = Date.now()): RateLimitResult {
    const status = this.checkStatus(key, now);
    if (!status.allowed) return status;

    const cutoff = now - this.windowMs;
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    existing.push(now);
    this.hits.set(key, existing);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
      retryAfterSeconds: 0,
    };
  }

  reset(key: string): void {
    this.hits.delete(key);
  }
}

const TEN_MINUTES_MS = 10 * 60 * 1000;
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const suggestLimiter = new SlidingWindowLimiter(10, TEN_MINUTES_MS);
const loginFailureLimiter = new SlidingWindowLimiter(5, FIFTEEN_MINUTES_MS);
const signupLimiter = new SlidingWindowLimiter(6, FIFTEEN_MINUTES_MS);
const passwordResetLimiter = new SlidingWindowLimiter(3, FIFTEEN_MINUTES_MS);
const keywordLimiter = new SlidingWindowLimiter(20, TEN_MINUTES_MS);
const onboardingLimiter = new SlidingWindowLimiter(20, TEN_MINUTES_MS);
const eventLimiter = new SlidingWindowLimiter(30, TEN_MINUTES_MS);
const scanLimiter = new SlidingWindowLimiter(40, TEN_MINUTES_MS);
const billingOrderLimiter = new SlidingWindowLimiter(12, TEN_MINUTES_MS);
const billingSyncLimiter = new SlidingWindowLimiter(45, TEN_MINUTES_MS);

export function checkSuggestRateLimit(ip: string, now = Date.now()): RateLimitResult {
  return suggestLimiter.consume(ip, now);
}

export function checkLoginRateLimit(key: string, now = Date.now()): RateLimitResult {
  return loginFailureLimiter.checkStatus(key, now);
}

export function recordFailedLoginAttempt(key: string, now = Date.now()): RateLimitResult {
  return loginFailureLimiter.consume(key, now);
}

export function clearLoginFailures(key: string): void {
  loginFailureLimiter.reset(key);
}

export function checkSignupRateLimit(key: string, now = Date.now()): RateLimitResult {
  return signupLimiter.consume(key, now);
}

export function checkPasswordResetRateLimit(key: string, now = Date.now()): RateLimitResult {
  return passwordResetLimiter.consume(key, now);
}

export function checkKeywordRateLimit(userId: string, now = Date.now()): RateLimitResult {
  return keywordLimiter.consume(userId, now);
}

export function checkOnboardingRateLimit(userId: string, now = Date.now()): RateLimitResult {
  return onboardingLimiter.consume(userId, now);
}

export function checkEventRateLimit(ip: string, now = Date.now()): RateLimitResult {
  return eventLimiter.consume(ip, now);
}

export function checkScanRateLimit(ip: string, now = Date.now()): RateLimitResult {
  return scanLimiter.consume(ip, now);
}

export function checkBillingOrderRateLimit(userId: string, now = Date.now()): RateLimitResult {
  return billingOrderLimiter.consume(userId, now);
}

export function checkBillingSyncRateLimit(userId: string, now = Date.now()): RateLimitResult {
  return billingSyncLimiter.consume(userId, now);
}

export function getClientIp(headers: Headers): string {
  // Prefer platform-set headers over spoofable leftmost X-Forwarded-For values.
  const vercelIp = headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;

  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const parts = forwardedFor
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return 'unknown';
}
