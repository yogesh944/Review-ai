'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  QrCode,
  Settings2,
  Star,
  Store as StoreIcon,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import {
  EVENT_LABELS,
  formatDateShort,
  formatDateTime,
  formatRate,
  getBrandInitials,
  getEventBadgeClass,
  getQuotaProgress,
} from '@/lib/super-admin-ui';
import type {
  StoreWithStats,
  SuperAdminBrandDetail,
  SuperAdminBrandRow,
} from '@/lib/types';

interface SuperAdminBrandDrawerProps {
  brandRow: SuperAdminBrandRow;
  currentIndex: number;
  totalCount: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onOpenQrStudio: (store: StoreWithStats) => void;
  onOpenQuotaModal: (store: StoreWithStats) => void;
  unassignedStores: StoreWithStats[];
  isSavingAction: boolean;
  onAssignStore: (store: StoreWithStats, ownerId: string) => Promise<void>;
}

/**
 * Slide-over profile and 14-day usage analytics drawer for inspecting a single brand customer.
 */
export default function SuperAdminBrandDrawer({
  brandRow,
  currentIndex,
  totalCount,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onOpenQrStudio,
  onOpenQuotaModal,
  unassignedStores,
  isSavingAction,
  onAssignStore,
}: SuperAdminBrandDrawerProps) {
  const [detail, setDetail] = useState<SuperAdminBrandDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  const profileId = brandRow.profile.id;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setDetailError(null);
    setDetail(null);

    fetch(`/api/super-admin/brands/${profileId}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error || 'Could not load customer usage history.');
        }
        return (await res.json()) as SuperAdminBrandDetail;
      })
      .then((data) => {
        setDetail(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDetailError(err instanceof Error ? err.message : 'Failed to load usage details.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [profileId, brandRow.store?.monthly_quota, brandRow.store?.id]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      else if (e.key === 'ArrowRight' && hasNext) onNext();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  const profile = detail?.profile ?? brandRow.profile;
  const store = detail?.store ?? brandRow.store;
  const displayBrand = store?.name || profile.brand_name || 'Pending Onboarding';
  const displayCategory = store?.category || profile.brand_category || 'Not set';
  const displayCity = store?.city || profile.city || 'Not set';
  const totals = detail?.totals;
  const daily14d = detail?.dailyUsage14d ?? [];
  const recentEvents = detail?.recentEvents ?? [];

  const maxDailyTotal = Math.max(
    1,
    ...daily14d.map((d) => d.scans + d.suggestions + d.copies + d.whatsapp)
  );

  const quotaInfo = store
    ? getQuotaProgress(store.suggestions_this_month, store.monthly_quota)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1B18]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-drawer-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-[#E7E4DA] bg-[#FBFAF6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="border-b border-[#E7E4DA] bg-white px-5 sm:px-7 py-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B675E]">
            <span className="font-mono">
              Customer {currentIndex + 1} of {totalCount}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                disabled={!hasPrev}
                aria-label="Previous customer profile"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DAD6C9] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-[#F3F1E8] disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={!hasNext}
                aria-label="Next customer profile"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DAD6C9] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-[#F3F1E8] disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close customer profile"
                className="ml-1 rounded-lg border border-[#DAD6C9] bg-white p-1.5 text-[#1C1B18] transition-colors hover:bg-[#F3F1E8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E7E4DA] text-sm font-extrabold text-[#1C1B18]"
                style={{ backgroundColor: store?.accent_color ? `${store.accent_color}26` : '#FBF4C4' }}
              >
                {getBrandInitials(displayBrand)}
              </div>
              <div className="min-w-0">
                <h2
                  id="brand-drawer-title"
                  className="text-lg font-extrabold tracking-tight text-[#1C1B18] truncate"
                >
                  {displayBrand}
                </h2>
                <p className="text-xs text-[#6B675E] truncate">
                  {profile.full_name ? `${profile.full_name} · ` : ''}
                  <span className="font-mono">{profile.email}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono uppercase border ${
                  profile.auth_provider === 'google'
                    ? 'bg-[#FBF4C4] border-[#EDD600] text-[#1C1B18]'
                    : 'bg-[#F4F2EA] border-[#E7E4DA] text-[#6B675E]'
                }`}
              >
                {profile.auth_provider}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                  store
                    ? 'bg-[#1E8E4E]/10 border-[#1E8E4E]/30 text-[#1E8E4E]'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {store ? 'Store Live' : profile.onboarding_completed ? 'No Store' : 'Onboarding'}
              </span>
              {profile.role === 'superadmin' && (
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-mono uppercase bg-[#1C1B18] text-white">
                  superadmin
                </span>
              )}
            </div>
          </div>

          {store && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href={`/r/${store.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EDD600] bg-[#FBF4C4] hover:bg-[#F5DE4B] px-3 py-1.5 font-mono text-xs font-semibold text-[#1C1B18] transition-colors"
              >
                /r/{store.slug}
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => onOpenQrStudio(store)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <QrCode className="w-3.5 h-3.5" />
                QR Studio
              </button>
              <button
                type="button"
                onClick={() => onOpenQuotaModal(store)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Adjust Quota
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5">
          {/* Account & Brand Metadata */}
          <section className="rounded-2xl border border-[#E7E4DA] bg-white p-5 space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#6B675E]">
              Account &amp; Store Profile
            </h3>
            <div className="grid gap-3.5 sm:grid-cols-2 text-sm">
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs text-[#6B675E]">Owner</div>
                  <div className="font-semibold text-[#1C1B18] truncate">
                    {profile.full_name || 'Not specified'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs text-[#6B675E]">Login Email</div>
                  <div className="font-mono text-xs font-semibold text-[#1C1B18] break-all">
                    {profile.email}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Tag className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#6B675E]">Brand Type</div>
                  <div className="font-semibold text-[#1C1B18]">{displayCategory}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#6B675E]">Location</div>
                  <div className="font-semibold text-[#1C1B18]">
                    {displayCity}
                    {profile.country ? `, ${profile.country}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#6B675E]">Joined</div>
                  <div className="font-semibold text-[#1C1B18]">
                    {formatDateShort(profile.created_at)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <StoreIcon className="w-4 h-4 text-[#6B675E] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#6B675E]">Last Active</div>
                  <div className="font-mono text-xs font-semibold text-[#1C1B18]">
                    {formatDateTime(profile.last_seen_at)}
                  </div>
                </div>
              </div>
            </div>

            {store ? (
              <div className="border-t border-[#E7E4DA] pt-4 space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[#6B675E]">
                      <Star className="w-3.5 h-3.5" />
                      Google Destination (4–5★)
                    </div>
                    <div className="mt-1 font-mono font-semibold text-[#1C1B18] truncate" title={store.google_place_id}>
                      {store.google_place_id}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[#6B675E]">
                      <MessageCircle className="w-3.5 h-3.5 text-[#1E8E4E]" />
                      WhatsApp Care (1–3★)
                    </div>
                    <div className="mt-1 font-mono font-semibold text-[#1C1B18]">
                      {store.whatsapp_number ? `+${store.whatsapp_number}` : 'Not configured'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[#6B675E] mb-1.5">Brand Keywords</div>
                  {store.keywords && store.keywords.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {store.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-full border border-[#E7E4DA] bg-[#F4F2EA] px-2.5 py-0.5 text-xs font-medium text-[#1C1B18]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[#6B675E]">No custom keywords set.</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="border-t border-[#E7E4DA] pt-4 space-y-2.5">
                <p className="text-xs text-[#6B675E]">
                  This brand account has not created its store link yet.
                </p>
                {unassignedStores.length > 0 && (
                  <select
                    defaultValue=""
                    disabled={isSavingAction}
                    onChange={(e) => {
                      const target = unassignedStores.find((s) => s.id === e.target.value);
                      if (target) {
                        void onAssignStore(target, profile.id);
                        e.target.value = '';
                      }
                    }}
                    className="w-full rounded-lg border border-[#DAD6C9] bg-white px-3 py-2 text-xs text-[#1C1B18]"
                    aria-label="Assign legacy store to this brand account"
                  >
                    <option value="">Assign an unassigned legacy store...</option>
                    {unassignedStores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (/r/{s.slug})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </section>

          {/* Individual Usage & Conversion Metrics */}
          {store && (
            <section className="rounded-2xl border border-[#E7E4DA] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#6B675E]">
                  Usage Analytics (30 Days &amp; All-Time)
                </h3>
                {quotaInfo && (
                  <span className={`text-xs font-mono ${quotaInfo.labelClass}`}>
                    {store.suggestions_this_month} / {store.monthly_quota} MTD ({quotaInfo.pct}%)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] p-3.5">
                  <div className="text-[11px] font-mono uppercase text-[#6B675E]">QR Scans</div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[#1C1B18]">
                    {store.scans_30d}
                  </div>
                  <div className="text-[11px] text-[#6B675E]">
                    All-time: {totals ? totals.scans : '—'}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] p-3.5">
                  <div className="text-[11px] font-mono uppercase text-[#6B675E]">AI Drafts</div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[#1C1B18]">
                    {store.suggestions_30d}
                  </div>
                  <div className="text-[11px] text-[#6B675E]">
                    All-time: {totals ? totals.suggestions : '—'}
                  </div>
                </div>

                <div className="rounded-xl border border-[#EDD600] bg-[#FBF4C4] p-3.5">
                  <div className="text-[11px] font-mono uppercase text-[#6B675E]">Google Copies</div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[#1C1B18]">
                    {store.copies_30d}
                  </div>
                  <div className="text-[11px] text-[#1C1B18]">
                    {formatRate(store.copies_30d, store.scans_30d)} of scans
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E4DA] bg-[#F4F2EA] p-3.5">
                  <div className="text-[11px] font-mono uppercase text-[#1E8E4E]">WhatsApp</div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[#1C1B18]">
                    {store.whatsapp_30d}
                  </div>
                  <div className="text-[11px] text-[#6B675E]">
                    All-time: {totals ? totals.whatsapp : '—'}
                  </div>
                </div>
              </div>

              {/* Monthly AI Quota Bar */}
              {quotaInfo && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#6B675E]">
                    <span>Monthly AI Quota Consumption</span>
                    <span className="font-mono">
                      {Math.max(0, store.monthly_quota - store.suggestions_this_month)} remaining
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F2EA] border border-[#E7E4DA]">
                    <div
                      className={`h-full rounded-full transition-all ${quotaInfo.barClass}`}
                      style={{ width: `${quotaInfo.pct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* 14-Day Daily Usage Bar Chart */}
              <div className="border-t border-[#E7E4DA] pt-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1C1B18]">14-Day Activity Breakdown</span>
                  <div className="flex items-center gap-3 text-[11px] text-[#6B675E]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#1C1B18]" /> Scans &amp; Drafts
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#F5DE4B] border border-[#D4BE00]" /> Google
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#1E8E4E]" /> WhatsApp
                    </span>
                  </div>
                </div>

                {loading ? (
                  <div className="h-24 rounded-xl bg-[#F4F2EA] animate-pulse" />
                ) : detailError ? (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {detailError}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] items-end gap-1.5 h-24 rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] px-2.5 pt-3 pb-2">
                      {daily14d.map((day) => {
                        const baseActivity = day.scans + day.suggestions;
                        const totalDay = baseActivity + day.copies + day.whatsapp;
                        const barHeightPct =
                          totalDay > 0 ? Math.max(10, Math.round((totalDay / maxDailyTotal) * 100)) : 4;
                        const scanSuggestPct = totalDay > 0 ? (baseActivity / totalDay) * 100 : 100;
                        const copyPct = totalDay > 0 ? (day.copies / totalDay) * 100 : 0;
                        const waPct = totalDay > 0 ? (day.whatsapp / totalDay) * 100 : 0;

                        return (
                          <div
                            key={day.date}
                            className="group relative flex h-full items-end justify-center"
                            title={`${day.label}: ${day.scans} scans, ${day.suggestions} AI drafts, ${day.copies} Google, ${day.whatsapp} WhatsApp`}
                          >
                            <div
                              className={`w-full max-w-[14px] overflow-hidden rounded-t-sm flex flex-col-reverse ${
                                totalDay === 0 ? 'bg-[#E7E4DA]' : ''
                              }`}
                              style={{ height: `${barHeightPct}%` }}
                            >
                              {totalDay > 0 && (
                                <>
                                  <div className="bg-[#1C1B18]" style={{ height: `${scanSuggestPct}%` }} />
                                  <div className="bg-[#F5DE4B]" style={{ height: `${copyPct}%` }} />
                                  <div className="bg-[#1E8E4E]" style={{ height: `${waPct}%` }} />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#6B675E] px-1">
                      <span>{daily14d[0]?.label ?? ''}</span>
                      <span>Last 14 days (UTC)</span>
                      <span>{daily14d[daily14d.length - 1]?.label ?? ''}</span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Individual Store Event Timeline */}
          <section className="rounded-2xl border border-[#E7E4DA] bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E7E4DA] bg-[#F4F2EA] px-5 py-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#6B675E]">
                Customer Event Log
              </h3>
              <span className="text-[11px] font-mono text-[#6B675E]">
                {loading ? 'Loading...' : `Latest ${recentEvents.length}`}
              </span>
            </div>

            {loading ? (
              <div className="p-5 space-y-2">
                <div className="h-8 rounded-lg bg-[#F4F2EA] animate-pulse" />
                <div className="h-8 rounded-lg bg-[#F4F2EA] animate-pulse" />
              </div>
            ) : recentEvents.length === 0 ? (
              <div className="px-5 py-6 text-xs text-[#6B675E]">
                No QR scans, AI drafts, Google copies, or WhatsApp feedback recorded for this customer yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E4DA]">
                {recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 px-5 py-2.5 text-xs hover:bg-[#FBFAF6]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getEventBadgeClass(
                          ev.type
                        )}`}
                      >
                        {EVENT_LABELS[ev.type]}
                      </span>
                      {ev.rating !== null && (
                        <span className="rounded-full border border-[#EDD600] bg-[#FBF4C4] px-2 py-0.5 font-mono text-[11px] text-[#1C1B18]">
                          {ev.rating}/5★
                        </span>
                      )}
                    </div>
                    <time
                      dateTime={ev.created_at}
                      suppressHydrationWarning
                      className="font-mono text-[11px] text-[#6B675E] shrink-0"
                    >
                      {formatDateTime(ev.created_at)}
                    </time>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
