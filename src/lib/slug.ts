export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeAccentColor(color: string | null | undefined): string {
  if (!color) return '#2563eb';
  const trimmed = color.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : '#2563eb';
}
