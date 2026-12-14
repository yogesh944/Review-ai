import { useId, type ReactElement, type SVGProps } from 'react';

/* ------------------------------------------------------------------ */
/*  Brand marks                                                        */
/* ------------------------------------------------------------------ */

type IconProps = SVGProps<SVGSVGElement>;

/** Official four-colour Google "G". */
export function GoogleIcon(props: IconProps) {
    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
            <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
            <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
            <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
            <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
        </svg>
    );
}

const WA_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

/** WhatsApp app icon: brand-green gradient tile with the white glyph. */
export function WhatsAppIcon(props: IconProps) {
    const gradId = useId();
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
            <defs>
                <linearGradient id={gradId} x1="12" y1="0" x2="12" y2="24" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#5BEB85" />
                    <stop offset="1" stopColor="#1FB855" />
                </linearGradient>
            </defs>
            <rect width="24" height="24" rx="5.5" fill={`url(#${gradId})`} />
            <g transform="translate(3.4 3.4) scale(0.717)">
                <path fill="#fff" d={WA_PATH} />
            </g>
        </svg>
    );
}

/** Five-point rating stars in Google's review gold. `rating` may be fractional. */
export function GoogleStars({ rating = 5, className = 'h-4 w-4' }: { rating?: number; className?: string }) {
    const clipScope = useId();
    const path = 'M12 2.5l2.94 6.06 6.56.9-4.8 4.56 1.2 6.58L12 17.4l-5.9 3.2 1.2-6.58-4.8-4.56 6.56-.9z';
    return (
        <span className="inline-flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
            {[0, 1, 2, 3, 4].map((i) => {
                const fill = Math.max(0, Math.min(1, rating - i));
                const clipId = `${clipScope}-${i}`;
                return (
                    <svg key={i} viewBox="0 0 24 24" className={className} aria-hidden="true">
                        <defs>
                            <clipPath id={clipId}>
                                <rect width={24 * fill} height="24" />
                            </clipPath>
                        </defs>
                        <path d={path} fill="#DADCE0" />
                        <path d={path} fill="#FBBC04" clipPath={`url(#${clipId})`} />
                    </svg>
                );
            })}
        </span>
    );
}

/* ------------------------------------------------------------------ */
/*  QR code (sample, decorative)                                       */
/* ------------------------------------------------------------------ */

const QR_ROWS = [
    "1111111000001010011100101010101111111",
    "1000001001110110001000011100101000001",
    "1011101011011111110001010110101011101",
    "1011101010010110010001001100101011101",
    "1011101000001010110110010010001011101",
    "1000001001010010110010100000001000001",
    "1111111010101010101010101010101111111",
    "0000000000100001010010100101100000000",
    "0001101100110100001001111100100001100",
    "0000100001001110110110000100001011110",
    "1011111011010010001010110100011100001",
    "0111110111111011111110011011011001100",
    "1101001100101101101111010000101101000",
    "1000100011001011000000001011110010110",
    "0001101000110011010111100011100011111",
    "0101000001001010011011011011111011100",
    "0010001101100101111100001101101000110",
    "0000100010010011000011110001010100110",
    "1111001010101110111100110111010101001",
    "1101110010111110010100111101101011011",
    "1101101011011111110000101001111011011",
    "0010110011000110000100111111100110100",
    "0011111110001001000011110101000011101",
    "0010100111010011110110010101110100100",
    "1101011000010111001001101100000001001",
    "1101110011100111000011100110001011000",
    "1101011001000110011001111001001100101",
    "1010110101101011100101010010110111100",
    "1001001001011111010000000101111110100",
    "0000000010101100001011000101100011100",
    "1111111011010011110001110110101011101",
    "1000001001110111000010011101100011011",
    "1011101011110100010010000011111110000",
    "1011101010101011101100101111101101100",
    "1011101000000111101110110001000110011",
    "1000001000110000100010011011001111111",
    "1111111001100010011001010000101000001"
];
const QR_N = QR_ROWS.length;

const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x >= QR_N - 8 && y < 8) || (x < 8 && y >= QR_N - 8);
const inLogo = (x: number, y: number) => Math.abs(x - (QR_N - 1) / 2) < 4.5 && Math.abs(y - (QR_N - 1) / 2) < 4.5;

/** Finder "eye": 7x7 ring, 3x3 centre, softly rounded. */
function Eye({ x, y }: { x: number; y: number }) {
    return (
        <g>
            <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1.9" fill="none" stroke="#202124" strokeWidth="1" />
            <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.9" fill="#202124" />
        </g>
    );
}

/**
 * Sample QR code with rounded modules and a centre badge.
 * Encoded with high error correction so the badge doesn't break scanning.
 * Swap QR_ROWS for your store's real matrix if you want it to point somewhere real.
 */
export function QrCodeArt({ className, badge = 'google' }: { className?: string; badge?: 'google' | 'whatsapp' | 'none' }) {
    const pad = 1;
    const size = QR_N + pad * 2;
    const dots: ReactElement[] = [];
    QR_ROWS.forEach((row, y) => {
        [...row].forEach((c, x) => {
            if (c === '1' && !inFinder(x, y) && !inLogo(x, y)) {
                dots.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" rx="0.32" />);
            }
        });
    });
    const c = (QR_N - 1) / 2 - 3.5;
    return (
        <svg viewBox={`${-pad} ${-pad} ${size} ${size}`} role="img" aria-label="Sample QR code" className={className}>
            <rect x={-pad} y={-pad} width={size} height={size} fill="#fff" />
            <g fill="#202124">{dots}</g>
            <Eye x={0} y={0} />
            <Eye x={QR_N - 7} y={0} />
            <Eye x={0} y={QR_N - 7} />
            {badge !== 'none' && (
                <g transform={`translate(${c} ${c})`}>
                    <rect x="-0.4" y="-0.4" width="8.8" height="8.8" rx="2.2" fill="#fff" />
                    <rect x="0.4" y="0.4" width="7.2" height="7.2" rx="1.8" fill="#fff" stroke="#DADCE0" strokeWidth="0.15" />
                    {badge === 'google' ? (
                        <GoogleIcon x="1.6" y="1.6" width="4.8" height="4.8" />
                    ) : (
                        <WhatsAppIcon x="1.6" y="1.6" width="4.8" height="4.8" />
                    )}
                </g>
            )}
        </svg>
    );
}

/* ------------------------------------------------------------------ */
/*  Illustrative product pieces used on the landing page               */
/* ------------------------------------------------------------------ */

const shadow = 'shadow-[0_1px_2px_rgba(28,27,24,0.06),0_18px_36px_-20px_rgba(28,27,24,0.35)]';

/** Acrylic counter standee with QR. */
export function QrStandee({ brand = 'Sharma Sweets', className = '' }: { brand?: string; className?: string }) {
    return (
        <div className={`relative ${className}`}>
            {/* stand foot */}
            <div className="absolute inset-x-6 -bottom-2 h-3 rounded-b-xl bg-[#DADCE0]" />
            <div className={`relative overflow-hidden rounded-2xl border border-[#DADCE0] bg-white ${shadow}`}>
                <div className="flex items-center justify-between bg-[#202124] px-4 py-2.5 text-white">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em]">{brand}</span>
                    <GoogleStars rating={5} className="h-3 w-3" />
                </div>
                <div className="px-4 pb-4 pt-4">
                    <p className="text-[17px] font-extrabold leading-tight tracking-tight">Loved your visit? Scan &amp; tell us.</p>
                    <div className="mt-3.5 rounded-xl border border-[#DADCE0] p-2">
                        <QrCodeArt className="h-auto w-full" />
                    </div>
                    <div className="mt-3 flex items-center justify-center gap-3 text-[11px] font-semibold text-[#5F6368]">
                        <span className="inline-flex items-center gap-1.5"><GoogleIcon className="h-4 w-4" /> Rate on Google</span>
                        <span className="h-3 w-px bg-[#DADCE0]" />
                        <span className="inline-flex items-center gap-1.5"><WhatsAppIcon className="h-4 w-4" /> Tell us</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

/** Google-style review with a draft the customer can edit. */
export function GoogleReviewCard({ className = '' }: { className?: string }) {
    return (
        <div className={`rounded-2xl border border-[#DADCE0] bg-white p-4 ${shadow} ${className}`}>
            <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A73E8] text-sm font-bold text-white">A</span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight">Aman Verma</p>
                    <p className="text-[11px] leading-tight text-[#5F6368]">Posting publicly on Google</p>
                </div>
                <GoogleIcon className="h-5 w-5 shrink-0" />
            </div>
            <div className="mt-3 flex items-center gap-2">
                <GoogleStars rating={5} className="h-4 w-4" />
                <span className="text-[11px] text-[#5F6368]">Draft</span>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-[#3C4043]">
                Mithai ekdum fresh thi aur staff bhi bahut helpful tha. Kaju katli must try!
                <span className="ml-0.5 inline-block h-3.5 w-px translate-y-0.5 bg-[#1A73E8]" />
            </p>
            <div className="mt-3.5 flex items-center gap-2">
                <span className="rounded-full bg-[#1A73E8] px-3.5 py-1.5 text-[11px] font-semibold text-white">Copy &amp; post</span>
                <span className="rounded-full border border-[#DADCE0] px-3.5 py-1.5 text-[11px] font-semibold text-[#3C4043]">Edit</span>
            </div>
        </div>
    );
}

function Ticks({ className = '' }: { className?: string }) {
    return (
        <svg viewBox="0 0 16 11" className={`h-2.5 w-3.5 ${className}`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 6l3 3 6.5-7.5" />
            <path d="M6.5 8.2l.8.8L14 1.5" />
        </svg>
    );
}

/** WhatsApp chat: private 1–3★ feedback and the owner's reply. */
export function WhatsAppChatCard({ className = '' }: { className?: string }) {
    return (
        <div className={`overflow-hidden rounded-2xl border border-[#DADCE0] bg-white ${shadow} ${className}`}>
            <div className="flex items-center gap-2.5 bg-[#008069] px-3.5 py-2.5 text-white">
                <WhatsAppIcon className="h-6 w-6" />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight">Store care · Sharma Sweets</p>
                    <p className="text-[10.5px] leading-tight text-white/75">New private feedback</p>
                </div>
            </div>
            <div className="space-y-2 bg-[#EFEAE2] px-3 py-3">
                <div className="max-w-[88%] rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[13px] leading-snug shadow-sm">
                    <p className="mb-0.5 text-[11px] font-semibold text-[#008069]">Riya · 2★</p>
                    Billing counter pe bahut wait karna pada.
                    <span className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#80868B]">
                        <span className="flex gap-1">
                            <span className="rounded bg-[#F1F3F4] px-1.5 py-px font-medium">Long wait</span>
                            <span className="rounded bg-[#F1F3F4] px-1.5 py-px font-medium">Billing</span>
                        </span>
                        4:12 PM
                    </span>
                </div>
                <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm bg-[#D9FDD3] px-3 py-2 text-[13px] leading-snug shadow-sm">
                    Sorry for the wait, Riya. Your next order is on us.
                    <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#80868B]">
                        4:14 PM <Ticks className="text-[#53BDEB]" />
                    </span>
                </div>
            </div>
        </div>
    );
}