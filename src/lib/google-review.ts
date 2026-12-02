/**
 * Helpers for validating and building official Google review links from either
 * a Google Place ID (e.g. ChIJ...) or a direct Google review URL.
 */

const GOOGLE_HOST_PATTERN =
  /^(?:[a-z0-9-]+\.)*google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/i;

export function isGoogleReviewHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'g.page' || lower === 'goo.gl' || lower === 'maps.app.goo.gl') {
    return true;
  }
  return GOOGLE_HOST_PATTERN.test(lower);
}

function parseGoogleHttpsUrl(value: string): URL | null {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    if (!isGoogleReviewHost(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isValidGooglePlaceOrUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (/^https?:\/\//i.test(trimmed)) {
    return parseGoogleHttpsUrl(trimmed) !== null;
  }

  // Reject other URL schemes (e.g. javascript:, data:) or paths/whitespace in Place IDs.
  if (/[/:]/.test(trimmed) || /\s/.test(trimmed)) {
    return false;
  }

  return true;
}

export function buildGoogleReviewUrl(placeIdOrUrl: string): string {
  const trimmed = placeIdOrUrl.trim();
  const googleUrl = parseGoogleHttpsUrl(trimmed);
  if (googleUrl) {
    return googleUrl.toString();
  }

  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(trimmed)}`;
}
