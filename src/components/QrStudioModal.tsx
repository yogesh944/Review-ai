'use client';

import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { detectImageMimeFromBytes } from '@/lib/image-sniffer';
import {
  DEFAULT_QR_POSTER_OPTIONS,
  QR_THEMES,
  loadImageElement,
  renderQrPosterToCanvas,
  resolveLogoFetchUrl,
  type QrDotStyle,
  type QrEyeStyle,
  type QrLogoMode,
  type QrPosterOptions,
} from '@/lib/qr-poster';
import type { StoreWithStats } from '@/lib/types';

const LOGO_MODES: Array<{ id: QrLogoMode; label: string }> = [
  { id: 'full-art', label: 'Full Logo Art' },
  { id: 'center-badge', label: 'Center Badge' },
  { id: 'none', label: 'Pattern Only' },
];

const DOT_STYLES: Array<{ id: QrDotStyle; label: string }> = [
  { id: 'dots', label: 'Dots' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'square', label: 'Square' },
];

const EYE_STYLES: Array<{ id: QrEyeStyle; label: string }> = [
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'square', label: 'Square' },
];

export default function QrStudioModal({
  store,
  onClose,
}: {
  store: StoreWithStats;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [options, setOptions] = useState<QrPosterOptions>(() => ({
    ...DEFAULT_QR_POSTER_OPTIONS,
    accentColor: store.accent_color || '#4a6fdc',
  }));
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | null>(null);
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
  const [logoSourceNote, setLogoSourceNote] = useState<string | null>(null);

  const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '');
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const reviewUrl = `${configuredBase || origin}/r/${store.slug}`;

  // Load either uploaded custom logo or store.logo_url via server proxy
  useEffect(() => {
    let active = true;
    const src = customLogoDataUrl ?? resolveLogoFetchUrl(store.logo_url);

    if (!src) {
      setLogoImage(null);
      setLogoSourceNote(
        store.logo_url
          ? 'Could not use logo URL; using auto brand emblem.'
          : 'No logo uploaded — using auto brand crest. Upload a PNG/SVG logo for exact brand art.'
      );
      return;
    }

    setLogoSourceNote('Loading logo...');
    void loadImageElement(src).then((img) => {
      if (!active) return;
      if (img) {
        setLogoImage(img);
        setLogoSourceNote(
          customLogoDataUrl ? 'Using uploaded brand logo.' : 'Using store logo URL.'
        );
      } else {
        setLogoImage(null);
        setLogoSourceNote('Logo failed to load; using auto brand emblem.');
      }
    });

    return () => {
      active = false;
    };
  }, [customLogoDataUrl, store.logo_url]);

  // Redraw preview canvas whenever options or loaded logo change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderQrPosterToCanvas({
      canvas,
      storeName: store.name,
      category: store.category,
      city: store.city,
      reviewUrl,
      options,
      logoImage,
    });
  }, [store.name, store.category, store.city, reviewUrl, options, logoImage]);

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setLogoSourceNote('Logo file must be under 5 MB.');
      return;
    }

    try {
      const headerSlice = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      const realMime = detectImageMimeFromBytes(headerSlice);
      if (!realMime) {
        setLogoSourceNote(
          'Invalid image file. Upload a genuine PNG, JPEG, GIF, WebP, or ICO file.'
        );
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCustomLogoDataUrl(reader.result);
          setOptions((prev) => ({
            ...prev,
            logoMode: prev.logoMode === 'none' ? 'full-art' : prev.logoMode,
          }));
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setLogoSourceNote('Could not read uploaded file.');
    }
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${store.slug}-qr-${options.logoMode}-${options.theme}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/45 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-studio-title"
    >
      <div className="w-full max-w-4xl rounded-lg bg-[#FFFFFF] border border-[#ECEEF2] overflow-hidden my-auto max-h-[94dvh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#ECEEF2] flex items-center justify-between gap-3 bg-[#FFFFFF] shrink-0">
          <div>
            <h2 id="qr-studio-title" className="text-lg font-semibold text-[#1F2937]">
              QR Standee Studio · {store.name}
            </h2>
            <p className="text-xs text-[#6B7280]">
              Full-logo artistic QR blending, styled eyes, color themes, and star footer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EEF2FF] hover:text-[#1F2937]"
            aria-label="Close QR studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Controls + Live Canvas Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12">
          {/* Controls */}
          <div className="md:col-span-6 p-5 sm:p-6 space-y-4 border-b md:border-b-0 md:border-r border-[#ECEEF2] bg-[#FFFFFF]">
            {/* Logo Integration Style */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[#6B7280] mb-1.5">
                Logo Integration
              </label>
              <div className="grid grid-cols-3 border border-[#ECEEF2] rounded-lg overflow-hidden">
                {LOGO_MODES.map((mode, idx) => {
                  const active = options.logoMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, logoMode: mode.id }))}
                      className={`py-2 text-xs font-semibold transition-colors ${
                        idx > 0 ? 'border-l border-[#ECEEF2]' : ''
                      } ${
                        active
                          ? 'bg-[#4A6FDC] text-white'
                          : 'bg-[#FFFFFF] text-[#6B7280] hover:text-[#1F2937] hover:bg-[#FAFAFA]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Brand Logo Upload */}
            {options.logoMode !== 'none' && (
              <div className="rounded-lg border border-[#ECEEF2] bg-[#EEF2FF] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#4A6FDC]/30 bg-[#FFFFFF] hover:border-[#4A6FDC] px-3 py-1.5 text-xs font-semibold text-[#4A6FDC] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Brand Logo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="sr-only"
                      />
                    </label>

                    {customLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setCustomLogoDataUrl(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#6B7280] hover:text-[#1F2937]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {logoSourceNote && (
                  <p className="text-[11px] text-[#6B7280]">{logoSourceNote}</p>
                )}

                {options.logoMode === 'full-art' && (
                  <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1.5">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#1F2937] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={options.autoColorFromLogo}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            autoColorFromLogo: e.target.checked,
                          }))
                        }
                        className="accent-[#4A6FDC]"
                      />
                      <span>Auto-match logo colors</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-[#1F2937] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={options.highContrastDots}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            highContrastDots: e.target.checked,
                          }))
                        }
                        className="accent-[#4A6FDC]"
                      />
                      <span>Bold scan dots</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Theme Selector */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[#6B7280] mb-1.5">
                Color Theme
              </label>
              <div className="grid grid-cols-2 gap-2">
                {QR_THEMES.map((theme) => {
                  const active = options.theme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, theme: theme.id }))}
                      className={`text-left rounded-lg px-3 py-2 border transition-colors ${
                        active
                          ? 'bg-[#EEF2FF] border-[#4A6FDC]'
                          : 'bg-[#FFFFFF] border-[#ECEEF2] hover:border-[#4A6FDC]/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1F2937]">{theme.label}</div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                        {theme.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {options.theme === 'brand' && (
              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Brand Color Override
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={options.accentColor}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        accentColor: e.target.value,
                        autoColorFromLogo: false,
                      }))
                    }
                    className="h-9 w-12 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] p-0.5 cursor-pointer"
                    aria-label="Theme accent color"
                  />
                  <input
                    type="text"
                    value={options.accentColor}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        accentColor: e.target.value,
                        autoColorFromLogo: false,
                      }))
                    }
                    className="flex-1 rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-1.5 text-sm font-mono text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC]"
                  />
                </div>
              </div>
            )}

            {/* Eyes & Pattern Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Corner Eyes
                </label>
                <div className="grid grid-cols-3 border border-[#ECEEF2] rounded-lg overflow-hidden">
                  {EYE_STYLES.map((eye, idx) => {
                    const active = options.eyeStyle === eye.id;
                    return (
                      <button
                        key={eye.id}
                        type="button"
                        onClick={() => setOptions((prev) => ({ ...prev, eyeStyle: eye.id }))}
                        className={`py-1.5 text-[11px] font-semibold transition-colors ${
                          idx > 0 ? 'border-l border-[#ECEEF2]' : ''
                        } ${
                          active
                            ? 'bg-[#4A6FDC] text-white'
                            : 'bg-[#FFFFFF] text-[#6B7280] hover:text-[#1F2937]'
                        }`}
                      >
                        {eye.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[#6B7280] mb-1.5">
                  QR Dots
                </label>
                <div className="grid grid-cols-3 border border-[#ECEEF2] rounded-lg overflow-hidden">
                  {DOT_STYLES.map((style, idx) => {
                    const active = options.dotStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setOptions((prev) => ({ ...prev, dotStyle: style.id }))}
                        className={`py-1.5 text-[11px] font-semibold transition-colors ${
                          idx > 0 ? 'border-l border-[#ECEEF2]' : ''
                        } ${
                          active
                            ? 'bg-[#4A6FDC] text-white'
                            : 'bg-[#FFFFFF] text-[#6B7280] hover:text-[#1F2937]'
                        }`}
                      >
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Star Rating Representation */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-mono uppercase tracking-wider text-[#6B7280]">
                  Star Rating Footer
                </label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={options.showStars}
                  onClick={() => setOptions((prev) => ({ ...prev, showStars: !prev.showStars }))}
                  className={`px-3 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    options.showStars
                      ? 'bg-[#4A6FDC] border-[#4A6FDC] text-white'
                      : 'bg-[#FFFFFF] border-[#ECEEF2] text-[#6B7280]'
                  }`}
                >
                  {options.showStars ? 'Shown' : 'Hidden'}
                </button>
              </div>

              {options.showStars && (
                <input
                  type="text"
                  maxLength={56}
                  value={options.starTagline}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, starTagline: e.target.value }))
                  }
                  placeholder="How was your visit? Tap to rate & post on Google"
                  className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-xs text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                />
              )}

              <label className="inline-flex items-center gap-2 text-xs text-[#6B7280] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.showUrl}
                  onChange={(e) => setOptions((prev) => ({ ...prev, showUrl: e.target.checked }))}
                  className="accent-[#4A6FDC]"
                />
                <span>Show short URL below stars</span>
              </label>
            </div>
          </div>

          {/* Live Poster Preview */}
          <div className="md:col-span-6 bg-[#FAFAFA] p-5 sm:p-6 flex flex-col items-center justify-center">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B7280] mb-3">
              Live Preview (960 × 1260 PNG)
            </p>
            <div className="w-full max-w-[300px] sm:max-w-[340px] border border-[#ECEEF2] bg-[#FFFFFF] rounded-lg overflow-hidden">
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
                aria-label={`QR poster preview for ${store.name}`}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#ECEEF2] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-xs font-mono text-[#6B7280] truncate max-w-md">{reviewUrl}</p>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-4 py-2 text-sm font-semibold text-[#1F2937]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-4 py-2 text-sm font-semibold text-white"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
