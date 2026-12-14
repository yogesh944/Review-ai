import type { EventType } from '@/lib/types';

export const EVENT_LABELS: Record<EventType, string> = {
  scan: 'QR Scan',
  suggest: 'Draft Generated',
  copy: 'Google Copy',
  whatsapp: 'WhatsApp Feedback',
};

export function getEventBadgeClass(type: EventType): string {
  if (type === 'whatsapp') {
    return 'bg-[#1E8E4E]/10 border-[#1E8E4E]/30 text-[#1E8E4E]';
  }
  if (type === 'copy') {
    return 'bg-[#1C1B18] border-[#1C1B18] text-white';
  }
  if (type === 'suggest') {
    return 'bg-[#FBF4C4] border-[#EDD600] text-[#1C1B18]';
  }
  return 'bg-[#F4F2EA] border-[#E7E4DA] text-[#6B675E]';
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getQuotaProgress(used: number, limit: number): {
  pct: number;
  barClass: string;
  labelClass: string;
} {
  if (limit <= 0) {
    return { pct: 0, barClass: 'bg-[#1C1B18]', labelClass: 'text-[#6B675E]' };
  }
  const pct = Math.min(100, Math.round((used / limit) * 100));
  if (pct >= 95) {
    return { pct, barClass: 'bg-red-600', labelClass: 'text-red-700 font-semibold' };
  }
  if (pct >= 75) {
    return { pct, barClass: 'bg-[#D4BE00]', labelClass: 'text-[#854D0E] font-semibold' };
  }
  return { pct, barClass: 'bg-[#1C1B18]', labelClass: 'text-[#6B675E]' };
}

export function formatRate(numerator: number, denominator: number): string {
  if (denominator <= 0) return '0%';
  return `${Math.round((numerator / denominator) * 100)}%`;
}

export function getBrandInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
