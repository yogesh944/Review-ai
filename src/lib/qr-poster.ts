import QRCode from 'qrcode';
import { normalizeAccentColor } from './slug';

export type QrThemeId = 'sunburst' | 'indigo' | 'minimal' | 'brand' | 'dark' | 'yellow';
export type QrDotStyle = 'rounded' | 'dots' | 'square';
export type QrLogoMode = 'full-art' | 'center-badge' | 'none';
export type QrEyeStyle = 'circle' | 'rounded' | 'square';

export interface QrPosterOptions {
  theme: QrThemeId;
  logoMode: QrLogoMode;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  accentColor: string;
  autoColorFromLogo: boolean;
  highContrastDots: boolean;
  showStars: boolean;
  starTagline: string;
  showUrl: boolean;
}

export interface QrThemePalette {
  id: QrThemeId;
  label: string;
  description: string;
  canvasBg: string;
  outerBorder: string;
  headerBg: string;
  headerText: string;
  headerSubtext: string;
  qrBoxBg: string;
  qrBoxBorder: string;
  moduleColor: string;
  finderOuterColor: string;
  finderInnerColor: string;
  logoRingColor: string;
  logoBadgeBg: string;
  logoBadgeText: string;
  starFill: string;
  starStroke: string;
  footerText: string;
  footerMuted: string;
}

export const QR_THEMES: Array<{ id: QrThemeId; label: string; description: string }> = [
  { id: 'sunburst', label: 'Sunburst & Ink', description: 'Vibrant #EDD600 header & warm cream frame' },
  { id: 'minimal', label: 'Minimal White', description: 'Pure white border with gold stars' },
  { id: 'brand', label: 'Brand Color', description: 'Matches logo or custom store color' },
  { id: 'dark', label: 'Dark & Yellow', description: 'Matte charcoal frame with bright stars' },
  { id: 'yellow', label: 'Yellow & Cream', description: 'Warm yellow standee with ink border' },
  { id: 'indigo', label: 'Indigo & White', description: 'Crisp indigo header & light neutral frame' },
];

export const DEFAULT_QR_POSTER_OPTIONS: QrPosterOptions = {
  theme: 'sunburst',
  logoMode: 'full-art',
  dotStyle: 'dots',
  eyeStyle: 'circle',
  accentColor: '#edd600',
  autoColorFromLogo: true,
  highContrastDots: false,
  showStars: true,
  starTagline: 'How was your visit? Tap to rate & post on Google',
  showUrl: true,
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 1;
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

export function getContrastTextColor(hex: string): '#141413' | '#ffffff' {
  return getRelativeLuminance(hex) > 0.6 ? '#141413' : '#ffffff';
}

/**
 * Ensures QR modules and finder eyes remain high-contrast against a white quiet zone.
 * Bright colors (such as yellow) are darkened or mapped to crisp charcoal ink.
 */
export function ensureDarkQrColor(hex: string): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return '#141413';
  const luminance = getRelativeLuminance(hex);
  if (luminance <= 0.32) {
    return `#${hex.replace('#', '').toLowerCase()}`;
  }
  // If color is saturated (not gray/yellow-white), darken it for a rich brand-tinted ink
  const maxC = Math.max(rgb[0], rgb[1], rgb[2]);
  const minC = Math.min(rgb[0], rgb[1], rgb[2]);
  const saturation = maxC === 0 ? 0 : (maxC - minC) / maxC;
  if (saturation > 0.45 && luminance < 0.68) {
    const scale = 0.42 / Math.max(luminance, 0.01);
    return rgbToHex(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale);
  }
  return '#141413';
}

export function resolveQrTheme(themeId: QrThemeId, rawAccent: string): QrThemePalette {
  const accent = normalizeAccentColor(rawAccent);
  const accentText = getContrastTextColor(accent);
  const safeDarkAccent = ensureDarkQrColor(accent);

  switch (themeId) {
    case 'brand':
      return {
        id: 'brand',
        label: 'Brand Color',
        description: 'Matches logo or custom store color',
        canvasBg: '#ffffff',
        outerBorder: safeDarkAccent,
        headerBg: accent,
        headerText: accentText,
        headerSubtext: accentText === '#141413' ? '#44403c' : '#f5f5f4',
        qrBoxBg: '#ffffff',
        qrBoxBorder: safeDarkAccent,
        moduleColor: safeDarkAccent,
        finderOuterColor: safeDarkAccent,
        finderInnerColor: getRelativeLuminance(accent) < 0.55 ? accent : safeDarkAccent,
        logoRingColor: safeDarkAccent,
        logoBadgeBg: accent,
        logoBadgeText: accentText,
        starFill: accent,
        starStroke: '#141413',
        footerText: '#141413',
        footerMuted: '#57534e',
      };
    case 'dark':
      return {
        id: 'dark',
        label: 'Dark & Yellow',
        description: 'Matte charcoal frame with yellow stars',
        canvasBg: '#141413',
        outerBorder: '#facc15',
        headerBg: '#141413',
        headerText: '#ffffff',
        headerSubtext: '#d6d3d1',
        qrBoxBg: '#ffffff',
        qrBoxBorder: '#facc15',
        moduleColor: '#141413',
        finderOuterColor: '#141413',
        finderInnerColor: '#ca8a04',
        logoRingColor: '#facc15',
        logoBadgeBg: '#141413',
        logoBadgeText: '#facc15',
        starFill: '#facc15',
        starStroke: '#facc15',
        footerText: '#ffffff',
        footerMuted: '#a8a29e',
      };
    case 'minimal':
      return {
        id: 'minimal',
        label: 'Minimal White',
        description: 'Pure white border with gold stars',
        canvasBg: '#ffffff',
        outerBorder: '#eceef2',
        headerBg: '#ffffff',
        headerText: '#1f2937',
        headerSubtext: '#6b7280',
        qrBoxBg: '#ffffff',
        qrBoxBorder: '#eceef2',
        moduleColor: '#1f2937',
        finderOuterColor: '#1f2937',
        finderInnerColor: '#4a6fdc',
        logoRingColor: '#4a6fdc',
        logoBadgeBg: '#eef2ff',
        logoBadgeText: '#4a6fdc',
        starFill: '#fbbf24',
        starStroke: '#1f2937',
        footerText: '#1f2937',
        footerMuted: '#6b7280',
      };
    case 'yellow':
      return {
        id: 'yellow',
        label: 'Yellow & White',
        description: 'Warm yellow header & cream standee',
        canvasBg: '#fefce8',
        outerBorder: '#141413',
        headerBg: '#facc15',
        headerText: '#141413',
        headerSubtext: '#44403c',
        qrBoxBg: '#ffffff',
        qrBoxBorder: '#141413',
        moduleColor: '#141413',
        finderOuterColor: '#141413',
        finderInnerColor: '#141413',
        logoRingColor: '#141413',
        logoBadgeBg: '#facc15',
        logoBadgeText: '#141413',
        starFill: '#fbbf24',
        starStroke: '#141413',
        footerText: '#141413',
        footerMuted: '#57534e',
      };
    case 'sunburst':
      return {
        id: 'sunburst',
        label: 'Sunburst & Ink',
        description: 'Vibrant #EDD600 header & warm cream frame',
        canvasBg: '#fffef7',
        outerBorder: '#efe6b0',
        headerBg: '#edd600',
        headerText: '#0f172a',
        headerSubtext: '#334155',
        qrBoxBg: '#ffffff',
        qrBoxBorder: '#0f172a',
        moduleColor: '#0f172a',
        finderOuterColor: '#0f172a',
        finderInnerColor: '#a16207',
        logoRingColor: '#0f172a',
        logoBadgeBg: '#edd600',
        logoBadgeText: '#0f172a',
        starFill: '#edd600',
        starStroke: '#0f172a',
        footerText: '#0f172a',
        footerMuted: '#475569',
      };
    case 'indigo':
    default:
      return {
        id: 'indigo',
        label: 'Indigo & White',
        description: 'Crisp indigo header & light neutral frame',
        canvasBg: '#fafafa',
        outerBorder: '#eceef2',
        headerBg: '#4a6fdc',
        headerText: '#ffffff',
        headerSubtext: '#eef2ff',
        qrBoxBg: '#ffffff',
        qrBoxBorder: '#eceef2',
        moduleColor: '#1f2937',
        finderOuterColor: '#1f2937',
        finderInnerColor: '#4a6fdc',
        logoRingColor: '#4a6fdc',
        logoBadgeBg: '#eef2ff',
        logoBadgeText: '#4a6fdc',
        starFill: '#fbbf24',
        starStroke: '#1f2937',
        footerText: '#1f2937',
        footerMuted: '#6b7280',
      };
  }
}

export function isFinderModule(row: number, col: number, size: number): boolean {
  const inTop = row >= 0 && row < 7;
  const inBottom = row >= size - 7 && row < size;
  const inLeft = col >= 0 && col < 7;
  const inRight = col >= size - 7 && col < size;
  return (inTop && inLeft) || (inTop && inRight) || (inBottom && inLeft);
}

export function isSeparatorModule(row: number, col: number, size: number): boolean {
  if (isFinderModule(row, col, size)) return false;
  const topLeft = row <= 7 && col <= 7;
  const topRight = row <= 7 && col >= size - 8;
  const bottomLeft = row >= size - 8 && col <= 7;
  return topLeft || topRight || bottomLeft;
}

export function isAlignmentModule(
  row: number,
  col: number,
  size: number,
  version: number
): boolean {
  if (version < 2 || version > 6) return false;
  const min = size - 9;
  const max = size - 5;
  return row >= min && row <= max && col >= min && col <= max;
}

export function isFormatInfoModule(row: number, col: number, size: number): boolean {
  if (isFinderModule(row, col, size) || isSeparatorModule(row, col, size)) return false;
  return (
    (row === 8 && col <= 8) ||
    (col === 8 && row <= 8) ||
    (row === 8 && col >= size - 8) ||
    (col === 8 && row >= size - 7)
  );
}

export function isModuleInsideLogoPad(
  row: number,
  col: number,
  size: number,
  clearFraction = 0.24
): boolean {
  const center = (size - 1) / 2;
  const halfSpan = (size * clearFraction) / 2;
  return Math.abs(row - center) <= halfSpan && Math.abs(col - center) <= halfSpan;
}

export function resolveLogoFetchUrl(rawLogoUrl: string | null | undefined): string | null {
  if (!rawLogoUrl) return null;
  const trimmed = rawLogoUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return `/api/admin/logo-proxy?url=${encodeURIComponent(trimmed)}`;
  }
  return null;
}

export async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Picks a vibrant dominant color from an RGBA pixel buffer (ignoring white/near-black).
 * Used to harmonize corner finder eyes and outer modules with an uploaded brand logo.
 */
export function extractDominantBrandColorFromRgba(
  data: Uint8ClampedArray,
  step = 4
): string | null {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i < data.length; i += 4 * step) {
    const a = data[i + 3];
    if (a < 140) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Skip near-white, near-black, or unsaturated grays
    if (lum > 0.9 || lum < 0.08 || sat < 0.28) continue;

    // Quantize to 24-step buckets
    const key = `${Math.round(r / 24)}-${Math.round(g / 24)}-${Math.round(b / 24)}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const entry of buckets.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }

  if (!best) return null;
  return rgbToHex(best.r / best.count, best.g / best.count, best.b / best.count);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number
) {
  const spikes = 5;
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const x = cx + Math.cos(rot) * r;
    const y = cy + Math.sin(rot) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    rot += step;
  }
  ctx.closePath();
}

function drawEyePattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cellSize: number,
  modulesSpan: number, // 7 for finder, 5 for alignment
  eyeStyle: QrEyeStyle,
  outerColor: string,
  innerColor: string
) {
  const total = cellSize * modulesSpan;
  const cx = x + total / 2;
  const cy = y + total / 2;

  if (eyeStyle === 'circle') {
    const outerR = total / 2;
    const gapR = (cellSize * (modulesSpan - 2)) / 2;
    const innerR = (cellSize * (modulesSpan - 4)) / 2;

    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, gapR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = innerColor;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const outerRadius = eyeStyle === 'square' ? 0 : cellSize * (modulesSpan === 7 ? 1.6 : 1.0);
  const gapOffset = cellSize;
  const gapSize = cellSize * (modulesSpan - 2);
  const gapRadius = eyeStyle === 'square' ? 0 : cellSize * (modulesSpan === 7 ? 1.05 : 0.6);
  const innerOffset = cellSize * 2;
  const innerSize = cellSize * (modulesSpan - 4);
  const innerRadius = eyeStyle === 'square' ? 0 : cellSize * 0.65;

  ctx.fillStyle = outerColor;
  drawRoundedRectPath(ctx, x, y, total, total, outerRadius);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  drawRoundedRectPath(ctx, x + gapOffset, y + gapOffset, gapSize, gapSize, gapRadius);
  ctx.fill();

  ctx.fillStyle = innerColor;
  drawRoundedRectPath(ctx, x + innerOffset, y + innerOffset, innerSize, innerSize, innerRadius);
  ctx.fill();
}

/**
 * Generates a bold, Scanova-like vector brand emblem on an offscreen canvas when
 * no image logo is uploaded (e.g. a geometric shield/crest with the store name).
 */
function buildAutoBrandEmblemCanvas(
  size: number,
  storeName: string,
  primaryColor: string
): HTMLCanvasElement {
  const art = document.createElement('canvas');
  art.width = size;
  art.height = size;
  const ctx = art.getContext('2d');
  if (!ctx) return art;

  const clean = storeName.trim() || 'STORE';
  const words = clean.toUpperCase().split(/\s+/).filter(Boolean);
  const emblemFill = getRelativeLuminance(primaryColor) > 0.88 ? '#facc15' : primaryColor;
  const emblemStroke = '#141413';
  const textOnEmblem = getContrastTextColor(emblemFill);

  // Shield / Crest silhouette spanning ~82% of the QR area
  const pad = size * 0.1;
  const w = size - pad * 2;
  const h = size - pad * 2;
  const cx = size / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, pad);
  ctx.quadraticCurveTo(pad + w * 0.85, pad, pad + w, pad + h * 0.14);
  ctx.lineTo(pad + w, pad + h * 0.56);
  ctx.quadraticCurveTo(pad + w * 0.96, pad + h * 0.84, cx, pad + h);
  ctx.quadraticCurveTo(pad + w * 0.04, pad + h * 0.84, pad, pad + h * 0.56);
  ctx.lineTo(pad, pad + h * 0.14);
  ctx.quadraticCurveTo(pad + w * 0.15, pad, cx, pad);
  ctx.closePath();

  ctx.fillStyle = emblemFill;
  ctx.fill();
  ctx.lineWidth = size * 0.032;
  ctx.strokeStyle = emblemStroke;
  ctx.stroke();

  // Inner dark band for crisp brand title
  const bandH = size * 0.28;
  const bandY = size * 0.37;
  ctx.fillStyle = emblemStroke;
  drawRoundedRectPath(ctx, pad + size * 0.06, bandY, w - size * 0.12, bandH, 14);
  ctx.fill();

  // Monogram letter at top of shield
  ctx.fillStyle = textOnEmblem;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(size * 0.18)}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText(clean.charAt(0).toUpperCase(), cx, pad + h * 0.19);

  // Brand name inside dark band
  const titleLine =
    words.length > 1 && clean.length > 10
      ? words.slice(0, 2).join(' ').slice(0, 14)
      : clean.toUpperCase().slice(0, 12);
  const titleFontSize =
    titleLine.length > 10
      ? Math.round(size * 0.088)
      : titleLine.length > 6
        ? Math.round(size * 0.112)
        : Math.round(size * 0.138);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${titleFontSize}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.fillText(titleLine, cx, bandY + bandH / 2 + 2);

  // 5 small stars near bottom tip of crest
  const starY = pad + h * 0.78;
  const starStep = size * 0.072;
  for (let i = -2; i <= 2; i++) {
    drawStarPath(ctx, cx + i * starStep, starY, size * 0.026, size * 0.011);
    ctx.fillStyle = textOnEmblem;
    ctx.fill();
  }
  ctx.restore();

  return art;
}

function drawMicroModuleShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dotStyle: QrDotStyle
) {
  if (dotStyle === 'dots') {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else if (dotStyle === 'rounded') {
    drawRoundedRectPath(ctx, x, y, size, size, size * 0.28);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, size, size);
  }
}

export interface RenderQrPosterInput {
  canvas: HTMLCanvasElement;
  storeName: string;
  category: string;
  city: string | null;
  reviewUrl: string;
  options: QrPosterOptions;
  logoImage: HTMLImageElement | null;
}

export function renderQrPosterToCanvas({
  canvas,
  storeName,
  category,
  city,
  reviewUrl,
  options,
  logoImage,
}: RenderQrPosterInput): void {
  const width = 960;
  const height = 1260;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const qr = QRCode.create(reviewUrl, {
    errorCorrectionLevel: options.logoMode === 'none' ? 'M' : 'H',
  });
  const moduleCount = qr.modules.size;
  const qrInnerSize = 540;
  const cellSize = qrInnerSize / moduleCount;

  // For full-art mode, build the artwork canvas first so we can sample logo colors
  let artCanvas: HTMLCanvasElement | null = null;
  let artData: Uint8ClampedArray | null = null;
  let detectedLogoColor: string | null = null;

  if (options.logoMode === 'full-art') {
    if (logoImage && logoImage.naturalWidth > 0 && logoImage.naturalHeight > 0) {
      artCanvas = document.createElement('canvas');
      artCanvas.width = qrInnerSize;
      artCanvas.height = qrInnerSize;
      const artCtx = artCanvas.getContext('2d');
      if (artCtx) {
        const box = qrInnerSize * 0.88;
        const scale = Math.min(box / logoImage.naturalWidth, box / logoImage.naturalHeight);
        const drawW = logoImage.naturalWidth * scale;
        const drawH = logoImage.naturalHeight * scale;
        artCtx.drawImage(
          logoImage,
          (qrInnerSize - drawW) / 2,
          (qrInnerSize - drawH) / 2,
          drawW,
          drawH
        );
        artData = artCtx.getImageData(0, 0, qrInnerSize, qrInnerSize).data;
        detectedLogoColor = extractDominantBrandColorFromRgba(artData);
      }
    } else {
      const fallbackAccent =
        options.theme === 'yellow'
          ? '#facc15'
          : options.theme === 'brand'
            ? options.accentColor
            : '#4a6fdc';
      artCanvas = buildAutoBrandEmblemCanvas(qrInnerSize, storeName, fallbackAccent);
      const artCtx = artCanvas.getContext('2d');
      if (artCtx) {
        artData = artCtx.getImageData(0, 0, qrInnerSize, qrInnerSize).data;
      }
    }
  }

  const effectiveAccent =
    options.autoColorFromLogo && detectedLogoColor && options.theme === 'brand'
      ? detectedLogoColor
      : options.accentColor;

  const palette = resolveQrTheme(options.theme, effectiveAccent);
  const storeInitial = storeName.trim().charAt(0).toUpperCase() || 'R';

  // 1. Standee Background
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, width, height);

  // 2. Top Header Band
  const headerHeight = 224;
  ctx.fillStyle = palette.headerBg;
  ctx.fillRect(0, 0, width, headerHeight);

  if (palette.id === 'minimal') {
    ctx.fillStyle = '#eceef2';
    ctx.fillRect(0, headerHeight - 2, width, 2);
  } else if (palette.id === 'dark') {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, width, 14);
  } else {
    ctx.fillStyle = palette.outerBorder;
    ctx.fillRect(0, headerHeight - 3, width, 3);
  }

  // Outer Frame Border
  ctx.strokeStyle = palette.outerBorder;
  ctx.lineWidth = palette.id === 'minimal' || palette.id === 'indigo' ? 4 : 6;
  ctx.strokeRect(3, 3, width - 6, height - 6);

  // Store Name + Subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.headerText;

  const cleanName = storeName.trim() || 'Store';
  const nameFontSize = cleanName.length > 24 ? 38 : cleanName.length > 16 ? 44 : 50;
  ctx.font = `700 ${nameFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText(cleanName.slice(0, 34), width / 2, 90);

  ctx.fillStyle = palette.headerSubtext;
  ctx.font = '500 24px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const subtitle = city ? `${category} · ${city}` : category;
  ctx.fillText(subtitle.slice(0, 48), width / 2, 148);

  // 3. White QR Card Container (preserves clean quiet zone)
  const cardSize = 626;
  const cardX = (width - cardSize) / 2;
  const cardY = 274;

  ctx.fillStyle = palette.qrBoxBg;
  drawRoundedRectPath(ctx, cardX, cardY, cardSize, cardSize, 24);
  ctx.fill();
  ctx.strokeStyle = palette.qrBoxBorder;
  ctx.lineWidth = 4;
  ctx.stroke();

  const qrOriginX = cardX + (cardSize - qrInnerSize) / 2;
  const qrOriginY = cardY + (cardSize - qrInnerSize) / 2;

  // Harmonize eye & outer dot color with detected logo color if present
  const artEyeOuter =
    options.autoColorFromLogo && detectedLogoColor
      ? ensureDarkQrColor(detectedLogoColor)
      : palette.finderOuterColor;
  const artEyeInner =
    options.autoColorFromLogo && detectedLogoColor
      ? getRelativeLuminance(detectedLogoColor) < 0.6
        ? detectedLogoColor
        : ensureDarkQrColor(detectedLogoColor)
      : palette.finderInnerColor;

  if (options.logoMode === 'full-art' && artCanvas && artData) {
    // 4A. Draw Full-Logo Artwork inside the QR square
    ctx.drawImage(artCanvas, qrOriginX, qrOriginY, qrInnerSize, qrInnerSize);

    // Clear crisp white boxes behind the 3 finder patterns (+1 cell separator) & alignment eye
    ctx.fillStyle = '#ffffff';
    const finderClear = cellSize * 8;
    ctx.fillRect(qrOriginX - 2, qrOriginY - 2, finderClear + 2, finderClear + 2);
    ctx.fillRect(
      qrOriginX + (moduleCount - 8) * cellSize,
      qrOriginY - 2,
      finderClear + 2,
      finderClear + 2
    );
    ctx.fillRect(
      qrOriginX - 2,
      qrOriginY + (moduleCount - 8) * cellSize,
      finderClear + 2,
      finderClear + 2
    );

    if (qr.version >= 2 && qr.version <= 6) {
      const alignStart = (moduleCount - 9) * cellSize;
      ctx.fillRect(
        qrOriginX + alignStart - 1,
        qrOriginY + alignStart - 1,
        cellSize * 5 + 2,
        cellSize * 5 + 2
      );
    }

    // Draw styled 7x7 corner finder eyes + 5x5 alignment eye
    drawEyePattern(
      ctx,
      qrOriginX,
      qrOriginY,
      cellSize,
      7,
      options.eyeStyle,
      artEyeOuter,
      artEyeInner
    );
    drawEyePattern(
      ctx,
      qrOriginX + (moduleCount - 7) * cellSize,
      qrOriginY,
      cellSize,
      7,
      options.eyeStyle,
      artEyeOuter,
      artEyeInner
    );
    drawEyePattern(
      ctx,
      qrOriginX,
      qrOriginY + (moduleCount - 7) * cellSize,
      cellSize,
      7,
      options.eyeStyle,
      artEyeOuter,
      artEyeInner
    );
    if (qr.version >= 2 && qr.version <= 6) {
      drawEyePattern(
        ctx,
        qrOriginX + (moduleCount - 9) * cellSize,
        qrOriginY + (moduleCount - 9) * cellSize,
        cellSize,
        5,
        options.eyeStyle,
        artEyeOuter,
        artEyeInner
      );
    }

    // Draw micro-dot QR modules blended over the artwork
    const baseDotScale = options.highContrastDots ? 0.56 : 0.46;
    const outerDotScale = options.highContrastDots ? 0.72 : 0.58;

    for (let row = 0; row < moduleCount; row++) {
      for (let col = 0; col < moduleCount; col++) {
        if (isFinderModule(row, col, moduleCount)) continue;
        if (isSeparatorModule(row, col, moduleCount)) continue;
        if (isAlignmentModule(row, col, moduleCount, qr.version)) continue;

        const isOn = qr.modules.get(row, col) === 1;
        const x = qrOriginX + col * cellSize;
        const y = qrOriginY + row * cellSize;

        // Sample artwork center pixel for this cell
        const sampleX = Math.min(
          qrInnerSize - 1,
          Math.max(0, Math.floor((col + 0.5) * cellSize))
        );
        const sampleY = Math.min(
          qrInnerSize - 1,
          Math.max(0, Math.floor((row + 0.5) * cellSize))
        );
        const idx = (sampleY * qrInnerSize + sampleX) * 4;
        const r = artData[idx];
        const g = artData[idx + 1];
        const b = artData[idx + 2];
        const a = artData[idx + 3];

        const isCritical =
          row === 6 || col === 6 || isFormatInfoModule(row, col, moduleCount);

        if (a < 35) {
          // Outside logo (white background): render ON modules cleanly like Scanova outer dots
          if (!isOn) continue;
          const dotSize = cellSize * (isCritical ? 0.74 : outerDotScale);
          const offset = (cellSize - dotSize) / 2;
          ctx.fillStyle = artEyeOuter;
          drawMicroModuleShape(ctx, x + offset, y + offset, dotSize, options.dotStyle);
          continue;
        }

        // Alpha-blend artwork pixel against white to know exact luminance
        const alphaNorm = a / 255;
        const blendR = r * alphaNorm + 255 * (1 - alphaNorm);
        const blendG = g * alphaNorm + 255 * (1 - alphaNorm);
        const blendB = b * alphaNorm + 255 * (1 - alphaNorm);
        const lum = (0.299 * blendR + 0.587 * blendG + 0.114 * blendB) / 255;

        const dotSize = cellSize * (isCritical ? 0.62 : baseDotScale);
        const offset = (cellSize - dotSize) / 2;

        if (isOn) {
          // Dark module: keep seamless if already dark, otherwise place dark micro-dot
          if (lum < 0.2) {
            ctx.fillStyle = 'rgba(20, 20, 19, 0.35)';
          } else {
            ctx.fillStyle = lum < 0.5 ? rgbToHex(blendR * 0.25, blendG * 0.25, blendB * 0.25) : '#141413';
          }
          drawMicroModuleShape(ctx, x + offset, y + offset, dotSize, options.dotStyle);
        } else {
          // Light module: keep untouched if already bright white, otherwise place white micro-dot
          if (lum > 0.86) continue;
          ctx.fillStyle = '#ffffff';
          drawMicroModuleShape(ctx, x + offset, y + offset, dotSize, options.dotStyle);
        }
      }
    }
  } else {
    // 4B. Standard / Center-Badge Mode
    drawEyePattern(
      ctx,
      qrOriginX,
      qrOriginY,
      cellSize,
      7,
      options.eyeStyle,
      palette.finderOuterColor,
      palette.finderInnerColor
    );
    drawEyePattern(
      ctx,
      qrOriginX + (moduleCount - 7) * cellSize,
      qrOriginY,
      cellSize,
      7,
      options.eyeStyle,
      palette.finderOuterColor,
      palette.finderInnerColor
    );
    drawEyePattern(
      ctx,
      qrOriginX,
      qrOriginY + (moduleCount - 7) * cellSize,
      cellSize,
      7,
      options.eyeStyle,
      palette.finderOuterColor,
      palette.finderInnerColor
    );

    ctx.fillStyle = palette.moduleColor;
    for (let row = 0; row < moduleCount; row++) {
      for (let col = 0; col < moduleCount; col++) {
        if (isFinderModule(row, col, moduleCount)) continue;
        if (
          options.logoMode === 'center-badge' &&
          isModuleInsideLogoPad(row, col, moduleCount, 0.235)
        ) {
          continue;
        }
        if (!qr.modules.get(row, col)) continue;

        const x = qrOriginX + col * cellSize;
        const y = qrOriginY + row * cellSize;

        if (options.dotStyle === 'dots') {
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, cellSize * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (options.dotStyle === 'rounded') {
          const inset = cellSize * 0.08;
          drawRoundedRectPath(
            ctx,
            x + inset,
            y + inset,
            cellSize - inset * 2,
            cellSize - inset * 2,
            cellSize * 0.28
          );
          ctx.fill();
        } else {
          ctx.fillRect(
            x,
            y,
            Math.ceil(cellSize * 100) / 100,
            Math.ceil(cellSize * 100) / 100
          );
        }
      }
    }

    if (options.logoMode === 'center-badge') {
      const padSize = Math.round(qrInnerSize * 0.23);
      const padX = width / 2 - padSize / 2;
      const padY = cardY + cardSize / 2 - padSize / 2;
      const padRadius = options.eyeStyle === 'circle' ? padSize / 2 : 22;

      ctx.fillStyle = '#ffffff';
      drawRoundedRectPath(ctx, padX - 8, padY - 8, padSize + 16, padSize + 16, padRadius + 6);
      ctx.fill();

      ctx.fillStyle = logoImage ? '#ffffff' : palette.logoBadgeBg;
      drawRoundedRectPath(ctx, padX, padY, padSize, padSize, padRadius);
      ctx.fill();

      ctx.strokeStyle = palette.logoRingColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      if (logoImage && logoImage.naturalWidth > 0 && logoImage.naturalHeight > 0) {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          padX + 6,
          padY + 6,
          padSize - 12,
          padSize - 12,
          Math.max(8, padRadius - 6)
        );
        ctx.clip();
        const box = padSize - 18;
        const scale = Math.min(box / logoImage.naturalWidth, box / logoImage.naturalHeight);
        const drawW = logoImage.naturalWidth * scale;
        const drawH = logoImage.naturalHeight * scale;
        ctx.drawImage(
          logoImage,
          width / 2 - drawW / 2,
          cardY + cardSize / 2 - drawH / 2,
          drawW,
          drawH
        );
        ctx.restore();
      } else {
        ctx.fillStyle = palette.logoBadgeText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 54px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillText(storeInitial, width / 2, cardY + cardSize / 2 + 2);
      }
    }
  }

  // 5. Star Rating Representation Below Template
  let cursorY = 968;

  if (options.showStars) {
    const starCount = 5;
    const spacing = 74;
    const startX = width / 2 - ((starCount - 1) * spacing) / 2;

    for (let i = 0; i < starCount; i++) {
      const cx = startX + i * spacing;
      drawStarPath(ctx, cx, cursorY, 27, 11.5);
      ctx.fillStyle = palette.starFill;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette.starStroke;
      ctx.stroke();
    }

    cursorY += 62;
    ctx.fillStyle = palette.footerText;
    ctx.font = '600 26px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const tagline = (options.starTagline || DEFAULT_QR_POSTER_OPTIONS.starTagline)
      .trim()
      .slice(0, 56);
    ctx.fillText(tagline, width / 2, cursorY);

    cursorY += 46;
    ctx.fillStyle = palette.footerMuted;
    ctx.font = '500 20px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText('1. Scan QR   ·   2. Tap 1–5 ★   ·   3. Share on Google', width / 2, cursorY);
  } else {
    ctx.fillStyle = palette.footerText;
    ctx.font = '600 26px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText('Scan to share your experience on Google', width / 2, cursorY + 20);
  }

  // 6. Bottom URL & Minimal Attribution
  if (options.showUrl) {
    ctx.fillStyle = palette.footerMuted;
    ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(reviewUrl.slice(0, 64), width / 2, 1168);
  }

  ctx.fillStyle = palette.footerMuted;
  ctx.font = '500 16px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('BizReviews', width / 2, 1212);
}
