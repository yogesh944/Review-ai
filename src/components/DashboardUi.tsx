import type { ReactNode } from 'react';
import { QrCode, Sparkles } from 'lucide-react';
import { GoogleIcon, GoogleStars, WhatsAppIcon } from '@/components/BrandIcons';

/* ------------------------------------------------------------------ */
/*  Shared look for the BizReviews dashboards (Google + WhatsApp theme) */
/*  ink #202124 · muted #5F6368 · border #DADCE0 · bg #F8F9FA          */
/*  Google blue #1A73E8 · WhatsApp green #25D366 / #188038             */
/* ------------------------------------------------------------------ */

export const ui = {
    page: 'min-h-dvh w-full overflow-x-hidden bg-[#F8F9FA] text-[#202124] antialiased flex flex-col',
    container: 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8',
    header: 'sticky top-0 z-40 w-full border-b border-[#DADCE0] bg-white/90 backdrop-blur-sm',
    card: 'rounded-2xl border border-[#DADCE0] bg-white',
    btn: 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    btnPrimary: 'bg-[#202124] text-white hover:bg-[#3C4043]',
    btnBlue: 'bg-[#1A73E8] text-white hover:bg-[#1765CC]',
    btnGhost: 'border border-[#DADCE0] bg-white text-[#202124] hover:bg-[#F1F3F4]',
    btnSoftBlue: 'bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC]',
    btnDanger: 'border border-[#F6C7C3] bg-white text-[#C5221F] hover:bg-[#FCE8E6]',
    input:
        'w-full rounded-lg border border-[#DADCE0] bg-white px-3.5 py-2 text-sm text-[#202124] placeholder:text-[#80868B] transition-colors focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20',
    label: 'mb-1 block text-xs font-semibold text-[#3C4043]',
    hint: 'mt-1 text-xs text-[#5F6368]',
    overlay: 'fixed inset-0 z-50 flex items-center justify-center bg-[#202124]/50 backdrop-blur-sm p-4',
    modal: 'w-full rounded-2xl border border-[#DADCE0] bg-white shadow-[0_24px_60px_-20px_rgba(32,33,36,0.35)]',
} as const;

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/* ----- icons for the four things a customer can do ----- */

export type EventKind = 'scan' | 'suggest' | 'copy' | 'whatsapp';

export function KindIcon({ kind, size = 'md' }: { kind: EventKind; size?: 'sm' | 'md' }) {
    const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-lg';
    const icon = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
    if (kind === 'whatsapp') return <WhatsAppIcon className={cx(box, 'shrink-0')} />;
    if (kind === 'copy')
        return (
            <span className={cx(box, 'flex shrink-0 items-center justify-center border border-[#DADCE0] bg-white')}>
                <GoogleIcon className={icon} />
            </span>
        );
    if (kind === 'suggest')
        return (
            <span className={cx(box, 'flex shrink-0 items-center justify-center bg-[#E8F0FE] text-[#1A73E8]')}>
                <Sparkles className={icon} />
            </span>
        );
    return (
        <span className={cx(box, 'flex shrink-0 items-center justify-center bg-[#F1F3F4] text-[#5F6368]')}>
            <QrCode className={icon} />
        </span>
    );
}

/* ----- small building blocks ----- */

export function Metric({
    kind,
    icon,
    label,
    value,
    hint,
    compact,
}: {
    compact?: boolean;
    kind?: EventKind;
    icon?: ReactNode;
    label: string;
    value: ReactNode;
    hint?: ReactNode;
}) {
    return (
        <div className={cx(ui.card, compact ? 'p-3' : 'p-4 sm:p-5')}>
            <div className="flex items-center gap-2.5">
                {icon ?? (kind ? <KindIcon kind={kind} size={compact ? 'sm' : 'md'} /> : null)}
                <span className={cx('font-medium text-[#5F6368]', compact ? 'whitespace-nowrap text-xs' : 'text-[13px]')}>{label}</span>
            </div>
            <p className={cx('mt-3 font-bold tabular-nums tracking-tight', compact ? 'text-2xl' : 'text-3xl')}>{value}</p>
            {hint && <p className="mt-1 text-xs text-[#5F6368]">{hint}</p>}
        </div>
    );
}

export function Panel({
    title,
    subtitle,
    action,
    children,
    className,
    flush,
}: {
    title?: ReactNode;
    subtitle?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
    flush?: boolean;
}) {
    return (
        <section className={cx(ui.card, 'overflow-hidden', className)}>
            {(title || action) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EAED] px-5 py-3.5">
                    <div>
                        {title && <h2 className="text-sm font-bold">{title}</h2>}
                        {subtitle && <p className="text-xs text-[#5F6368]">{subtitle}</p>}
                    </div>
                    {action}
                </div>
            )}
            <div className={flush ? '' : 'p-5'}>{children}</div>
        </section>
    );
}

export type Tone = 'neutral' | 'blue' | 'green' | 'red' | 'amber';
const TONES: Record<Tone, string> = {
    neutral: 'bg-[#F1F3F4] border-[#E8EAED] text-[#5F6368]',
    blue: 'bg-[#E8F0FE] border-[#D2E3FC] text-[#1A73E8]',
    green: 'bg-[#E6F4EA] border-[#CEEAD6] text-[#188038]',
    red: 'bg-[#FCE8E6] border-[#F6C7C3] text-[#C5221F]',
    amber: 'bg-[#FEF7E0] border-[#FDE293] text-[#B06000]',
};

/** Pill tone for a billing status coming from getPlanBadgeMeta(...).state.status */
export function planTone(status: string): Tone {
    if (status === 'active') return 'green';
    if (status === 'comped') return 'blue';
    if (status === 'expired' || status === 'unpaid' || status === 'cancelled') return 'red';
    return 'neutral';
}

export function Pill({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
    return (
        <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', TONES[tone], className)}>
            {children}
        </span>
    );
}

export function LiveBadge({ status, className }: { status: 'connecting' | 'realtime' | 'sync' | 'reconnecting'; className?: string }) {
    const label =
        status === 'realtime' ? 'Live' : status === 'sync' ? 'Auto-sync' : status === 'reconnecting' ? 'Reconnecting' : 'Connecting';
    return (
        <span
            className={cx('inline-flex items-center gap-1.5 rounded-full border border-[#DADCE0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3C4043]', className)}
            title="Real-time connection status"
        >
            <span className={cx('h-1.5 w-1.5 rounded-full', status === 'reconnecting' ? 'bg-[#F9AB00]' : 'animate-pulse bg-[#25D366]')} />
            {label}
        </span>
    );
}

export function Avatar({ initials, tint, size = 'md' }: { initials: string; tint?: string; size?: 'md' | 'lg' }) {
    return (
        <span
            className={cx(
                'flex shrink-0 items-center justify-center rounded-xl border border-[#DADCE0] font-bold text-[#202124]',
                size === 'lg' ? 'h-12 w-12 text-sm' : 'h-9 w-9 text-xs'
            )}
            style={{ backgroundColor: tint ? `${tint}22` : '#F1F3F4' }}
        >
            {initials}
        </span>
    );
}

/** Google vs WhatsApp outcome bar with legend. */
export function OutcomeSplit({ google, whatsapp }: { google: number; whatsapp: number }) {
    const total = google + whatsapp;
    const g = total > 0 ? Math.round((google / total) * 100) : 0;
    const w = total > 0 ? 100 - g : 0;
    return (
        <div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F1F3F4]">
                <div className="bg-[#1A73E8] transition-all" style={{ width: `${g}%` }} />
                <div className="bg-[#25D366] transition-all" style={{ width: `${w}%` }} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                    <GoogleIcon className="h-4 w-4" />
                    <strong className="text-[#202124]">{google}</strong> public reviews (4–5★) · {g}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <WhatsAppIcon className="h-4 w-4" />
                    <strong className="text-[#202124]">{whatsapp}</strong> private feedback (1–3★) · {w}%
                </span>
            </div>
        </div>
    );
}

/** Progress meter that turns amber / red as a quota fills up. */
export function UsageMeter({ used, limit, className }: { used: number; limit: number; className?: string }) {
    const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const bar = pct >= 90 ? 'bg-[#D93025]' : pct >= 70 ? 'bg-[#F9AB00]' : 'bg-[#1A73E8]';
    return (
        <div className={className}>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F3F4]">
                <div className={cx('h-full rounded-full transition-all', bar)} style={{ width: `${used > 0 ? Math.max(3, pct) : 0}%` }} />
            </div>
        </div>
    );
}

export function EventRow({
    type,
    label,
    title,
    slug,
    rating,
    time,
    isoTime,
    onTitleClick,
}: {
    type: EventKind;
    label: string;
    title: string;
    slug?: string | null;
    rating: number | null;
    time: string;
    isoTime: string;
    onTitleClick?: () => void;
}) {
    return (
        <div className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[#F8F9FA]">
            <KindIcon kind={type} size="sm" />
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{label}</p>
                {(title || slug) && (
                    <p className="truncate text-xs text-[#5F6368]">
                        {title &&
                            (onTitleClick ? (
                                <button type="button" onClick={onTitleClick} className="text-[#3C4043] underline-offset-4 hover:underline">
                                    {title}
                                </button>
                            ) : (
                                <span className="text-[#3C4043]">{title}</span>
                            ))}
                        {title && slug && <span className="text-[#80868B]"> · </span>}
                        {slug && <span>/r/{slug}</span>}
                    </p>
                )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                {rating !== null && <GoogleStars rating={rating} className="h-3.5 w-3.5" />}
                <time dateTime={isoTime} suppressHydrationWarning className="text-xs tabular-nums text-[#5F6368]">
                    {time}
                </time>
            </div>
        </div>
    );
}

export function IconTile({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'blue' | 'green' }) {
    const t = tone === 'blue' ? 'bg-[#E8F0FE] text-[#1A73E8]' : tone === 'green' ? 'bg-[#E6F4EA] text-[#188038]' : 'bg-[#F1F3F4] text-[#5F6368]';
    return <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', t)}>{children}</span>;
}

/** Percentage 0-100 of used/limit. */
export const pctOf = (used: number, limit: number) => (limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0);