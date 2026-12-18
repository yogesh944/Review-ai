'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  QrCode,
  Settings2,
  ShieldCheck,
  Store as StoreIcon,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import { GoogleIcon, WhatsAppIcon } from '@/components/BrandIcons';
import { Avatar, EventRow, IconTile, Metric, Panel, Pill, UsageMeter, cx, planTone, ui } from '@/components/DashboardUi';
import { formatInrFromPaise, getBillingPlan } from '@/lib/billing';
import {
  EVENT_LABELS,
  formatDateShort,
  formatDateTime,
  formatRate,
  getBrandInitials,
  getPlanBadgeMeta,
} from '@/lib/super-admin-ui';
import type {
  PlanTier,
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
  onRefreshDashboard: () => Promise<void>;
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
  onRefreshDashboard,
}: SuperAdminBrandDrawerProps) {
  const [detail, setDetail] = useState<SuperAdminBrandDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [billingSaving, setBillingSaving] = useState(false);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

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
  }, [profileId, brandRow.store?.monthly_quota, brandRow.store?.id, reloadTick]);

  async function handlePlanOverride(
    action: 'grant_comp' | 'revoke_access',
    planTier?: PlanTier
  ) {
    setDetailError(null);
    setBillingNotice(null);
    setBillingSaving(true);
    try {
      const res = await fetch(`/api/super-admin/brands/${profileId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'grant_comp' ? { action, planTier } : { action }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setDetailError(payload.error || 'Could not update billing status.');
        return;
      }
      setBillingNotice(
        action === 'revoke_access'
          ? 'Plan locked — both Admin Dashboard and Store QR are now paused.'
          : 'Complimentary access granted — both Admin Dashboard and Store QR are unlocked.'
      );
      setReloadTick((t) => t + 1);
      await onRefreshDashboard();
    } catch {
      setDetailError('Network error while updating billing access.');
    } finally {
      setBillingSaving(false);
    }
  }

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
  const payments = detail?.payments ?? [];
  const planBadge = getPlanBadgeMeta(profile, profile.role === 'superadmin');

  const maxDailyTotal = Math.max(
    1,
    ...daily14d.map((d) => d.scans + d.suggestions + d.copies + d.whatsapp)
  );

  const quotaInfo = store
    ? {
      pct:
        store.monthly_quota > 0
          ? Math.min(100, Math.round((store.suggestions_this_month / store.monthly_quota) * 100))
          : 0,
    }
    : null;

  const planTonePill = planTone(planBadge.state.status);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#202124]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-drawer-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-[#DADCE0] bg-[#F8F9FA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="space-y-4 border-b border-[#DADCE0] bg-white px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between gap-2 text-xs text-[#5F6368]">
            <span>Brand {currentIndex + 1} of {totalCount}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={onPrev} disabled={!hasPrev} aria-label="Previous customer profile" className={cx(ui.btn, ui.btnGhost, 'px-2.5 py-1 text-xs')}>
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button type="button" onClick={onNext} disabled={!hasNext} aria-label="Next customer profile" className={cx(ui.btn, ui.btnGhost, 'px-2.5 py-1 text-xs')}>
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={onClose} aria-label="Close customer profile" className={cx(ui.btn, ui.btnGhost, 'ml-1 p-1.5')}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar initials={getBrandInitials(displayBrand)} tint={store?.accent_color || undefined} size="lg" />
              <div className="min-w-0">
                <h2 id="brand-drawer-title" className="truncate text-lg font-bold tracking-tight">{displayBrand}</h2>
                <p className="truncate text-xs text-[#5F6368]">{profile.full_name ? `${profile.full_name} · ` : ''}{profile.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill>
                {profile.auth_provider === 'google' ? <GoogleIcon className="h-3 w-3" /> : <Mail className="h-3 w-3" />}
                {profile.auth_provider === 'google' ? 'Google' : 'Email'}
              </Pill>
              <Pill tone={store && planBadge.state.hasAccess ? 'green' : store ? 'red' : 'amber'}>
                {store ? (planBadge.state.hasAccess ? 'Store live' : 'QR locked') : profile.onboarding_completed ? 'No store' : 'Onboarding'}
              </Pill>
              <Pill tone={planTonePill}>{planBadge.label}</Pill>
              {profile.role === 'superadmin' && <Pill tone="blue">Super admin</Pill>}
            </div>
          </div>

          {store && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/r/${store.slug}`} target="_blank" className={cx(ui.btn, ui.btnSoftBlue, 'py-1.5 text-xs')}>
                /r/{store.slug}<ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <button type="button" onClick={() => onOpenQrStudio(store)} className={cx(ui.btn, ui.btnPrimary, 'py-1.5 text-xs')}>
                <QrCode className="h-3.5 w-3.5" /> QR Studio
              </button>
              <button type="button" onClick={() => onOpenQuotaModal(store)} className={cx(ui.btn, ui.btnGhost, 'py-1.5 text-xs')}>
                <Settings2 className="h-3.5 w-3.5" /> Adjust quota
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-7">
          {/* Usage first */}
          {store && (
            <Panel
              title="Usage"
              subtitle="Last 30 days, with all-time totals"
              action={
                quotaInfo && (
                  <span className={cx('text-xs font-medium tabular-nums', quotaInfo.pct >= 90 ? 'text-[#C5221F]' : 'text-[#5F6368]')}>
                    AI quota {store.suggestions_this_month} / {store.monthly_quota} ({quotaInfo.pct}%)
                  </span>
                )
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Metric compact kind="scan" label="QR scans" value={store.scans_30d} hint={`All-time ${totals ? totals.scans : '—'}`} />
                <Metric compact kind="suggest" label="AI drafts" value={store.suggestions_30d} hint={`All-time ${totals ? totals.suggestions : '—'}`} />
                <Metric compact kind="copy" label="Google" value={store.copies_30d} hint={`${formatRate(store.copies_30d, store.scans_30d)} of scans`} />
                <Metric compact kind="whatsapp" label="WhatsApp" value={store.whatsapp_30d} hint={`All-time ${totals ? totals.whatsapp : '—'}`} />
              </div>

              {quotaInfo && (
                <div className="mt-5">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-[#5F6368]">
                    <span>Monthly AI quota</span>
                    <span className="tabular-nums">{Math.max(0, store.monthly_quota - store.suggestions_this_month)} remaining</span>
                  </div>
                  <UsageMeter used={store.suggestions_this_month} limit={store.monthly_quota} />
                </div>
              )}

              <div className="mt-5 border-t border-[#E8EAED] pt-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">14-day activity</span>
                  <div className="flex items-center gap-3 text-[11px] text-[#5F6368]">
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#BDC1C6]" /> Scans &amp; drafts</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#1A73E8]" /> Google</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#25D366]" /> WhatsApp</span>
                  </div>
                </div>

                {loading ? (
                  <div className="h-24 animate-pulse rounded-xl bg-[#F1F3F4]" />
                ) : detailError ? (
                  <div className="rounded-xl border border-[#F6C7C3] bg-[#FCE8E6] px-3 py-2 text-xs text-[#C5221F]">{detailError}</div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="grid h-28 grid-cols-[repeat(14,minmax(0,1fr))] items-end gap-1.5 rounded-xl border border-[#E8EAED] bg-[#F8F9FA] px-2.5 pb-2 pt-3">
                      {daily14d.map((day) => {
                        const baseActivity = day.scans + day.suggestions;
                        const totalDay = baseActivity + day.copies + day.whatsapp;
                        const barHeightPct = totalDay > 0 ? Math.max(10, Math.round((totalDay / maxDailyTotal) * 100)) : 4;
                        const scanSuggestPct = totalDay > 0 ? (baseActivity / totalDay) * 100 : 100;
                        const copyPct = totalDay > 0 ? (day.copies / totalDay) * 100 : 0;
                        const waPct = totalDay > 0 ? (day.whatsapp / totalDay) * 100 : 0;
                        return (
                          <div
                            key={day.date}
                            className="flex h-full items-end justify-center"
                            title={`${day.label}: ${day.scans} scans, ${day.suggestions} AI drafts, ${day.copies} Google, ${day.whatsapp} WhatsApp`}
                          >
                            <div
                              className={cx('flex w-full max-w-[16px] flex-col-reverse overflow-hidden rounded-t-sm', totalDay === 0 && 'bg-[#E8EAED]')}
                              style={{ height: `${barHeightPct}%` }}
                            >
                              {totalDay > 0 && (
                                <>
                                  <div className="bg-[#BDC1C6]" style={{ height: `${scanSuggestPct}%` }} />
                                  <div className="bg-[#1A73E8]" style={{ height: `${copyPct}%` }} />
                                  <div className="bg-[#25D366]" style={{ height: `${waPct}%` }} />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between px-1 text-[10px] text-[#5F6368]">
                      <span>{daily14d[0]?.label ?? ''}</span>
                      <span>Last 14 days (UTC)</span>
                      <span>{daily14d[daily14d.length - 1]?.label ?? ''}</span>
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          )}

          {/* Profile */}
          <Panel title="Account &amp; store">
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                { icon: UserCheck, label: 'Owner', value: profile.full_name || 'Not specified' },
                { icon: Mail, label: 'Login email', value: profile.email, small: true },
                { icon: Tag, label: 'Brand type', value: displayCategory },
                { icon: MapPin, label: 'Location', value: `${displayCity}${profile.country ? `, ${profile.country}` : ''}` },
                { icon: Calendar, label: 'Joined', value: formatDateShort(profile.created_at) },
                { icon: StoreIcon, label: 'Last active', value: formatDateTime(profile.last_seen_at) },
              ].map(({ icon: Icon, label, value, small }) => (
                <div key={label} className="flex items-start gap-2.5">
                  <IconTile><Icon className="h-4 w-4" /></IconTile>
                  <div className="min-w-0">
                    <div className="text-xs text-[#5F6368]">{label}</div>
                    <div className={cx('font-semibold', small && 'break-all text-xs')}>{value}</div>
                  </div>
                </div>
              ))}
            </div>

            {store ? (
              <div className="mt-5 space-y-4 border-t border-[#E8EAED] pt-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E8EAED] bg-[#F8F9FA] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[#5F6368]"><GoogleIcon className="h-3.5 w-3.5" /> Google destination (4–5★)</div>
                    <div className="mt-1 truncate font-mono font-semibold" title={store.google_place_id}>{store.google_place_id}</div>
                  </div>
                  <div className="rounded-xl border border-[#E8EAED] bg-[#F8F9FA] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[#5F6368]"><WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp care (1–3★)</div>
                    <div className="mt-1 font-mono font-semibold">{store.whatsapp_number ? `+${store.whatsapp_number}` : 'Not configured'}</div>
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[#5F6368]">Brand keywords</div>
                  {store.keywords && store.keywords.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {store.keywords.map((kw) => <Pill key={kw}>{kw}</Pill>)}
                    </div>
                  ) : (
                    <span className="text-[#5F6368]">No custom keywords set.</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-2.5 border-t border-[#E8EAED] pt-4">
                <p className="text-xs text-[#5F6368]">This brand account has not created its store link yet.</p>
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
                    className={cx(ui.input, 'py-2 text-xs')}
                    aria-label="Assign legacy store to this brand account"
                  >
                    <option value="">Assign an unassigned legacy store...</option>
                    {unassignedStores.map((s) => <option key={s.id} value={s.id}>{s.name} (/r/{s.slug})</option>)}
                  </select>
                )}
              </div>
            )}
          </Panel>

          {/* Billing */}
          <Panel
            title="Subscription & billing"
            action={<Pill tone={planTonePill}>{planBadge.label} · {planBadge.detail}</Pill>}
          >
            {billingNotice && (
              <div className="mb-4 rounded-xl border border-[#D2E3FC] bg-[#E8F0FE] px-3 py-2 text-xs font-medium text-[#1A73E8]">{billingNotice}</div>
            )}

            <div className="grid gap-3 text-xs sm:grid-cols-3">
              {[
                ['Access', planBadge.state.hasAccess ? 'Admin + QR unlocked' : 'Admin & QR locked'],
                ['Expiry date', planBadge.state.expiresAt ? formatDateShort(planBadge.state.expiresAt) : '—'],
                ['Last paid', profile.paid_at ? formatDateShort(profile.paid_at) : '—'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-[#E8EAED] bg-[#F8F9FA] px-3.5 py-2.5">
                  <div className="text-[#5F6368]">{k}</div>
                  <div className="mt-1 text-sm font-semibold">{v}</div>
                </div>
              ))}
            </div>

            {profile.role !== 'superadmin' && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E8EAED] pt-4">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#5F6368]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Override
                </span>
                <button type="button" disabled={billingSaving} onClick={() => void handlePlanOverride('grant_comp', 'silver_1m')} className={cx(ui.btn, ui.btnGhost, 'px-2.5 py-1 text-xs')}>+Silver 1M</button>
                <button type="button" disabled={billingSaving} onClick={() => void handlePlanOverride('grant_comp', 'gold_1y')} className={cx(ui.btn, ui.btnSoftBlue, 'px-2.5 py-1 text-xs')}>+Gold 1Y</button>
                <button type="button" disabled={billingSaving} onClick={() => void handlePlanOverride('grant_comp', 'platinum_1y')} className={cx(ui.btn, ui.btnSoftBlue, 'px-2.5 py-1 text-xs')}>+Platinum 1Y</button>
                {planBadge.state.hasAccess && (
                  <button type="button" disabled={billingSaving} onClick={() => void handlePlanOverride('revoke_access')} className={cx(ui.btn, ui.btnDanger, 'px-2.5 py-1 text-xs')}>
                    <Lock className="h-3 w-3" /> Lock admin &amp; QR
                  </button>
                )}
              </div>
            )}

            {payments.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-[#E8EAED] pt-4">
                <div className="text-xs font-semibold">Payments</div>
                <div className="divide-y divide-[#E8EAED] overflow-hidden rounded-xl border border-[#E8EAED]">
                  {payments.map((pay) => {
                    const meta = getBillingPlan(pay.plan_tier);
                    return (
                      <div key={pay.id} className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold">{meta?.name ?? pay.plan_tier} · {formatInrFromPaise(pay.amount_paise)}</div>
                          <div className="truncate font-mono text-[11px] text-[#5F6368]">{pay.razorpay_payment_id || pay.razorpay_order_id}</div>
                        </div>
                        <div className="text-right">
                          <Pill tone={pay.status === 'captured' ? 'green' : 'neutral'} className="capitalize">{pay.status}</Pill>
                          <div className="mt-0.5 text-[10px] text-[#5F6368]">{formatDateShort(pay.created_at)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Panel>

          {/* Event log */}
          <Panel
            title="Activity log"
            action={<span className="text-xs text-[#5F6368]">{loading ? 'Loading...' : `Latest ${recentEvents.length}`}</span>}
            flush
          >
            {loading ? (
              <div className="space-y-2 p-5">
                <div className="h-8 animate-pulse rounded-lg bg-[#F1F3F4]" />
                <div className="h-8 animate-pulse rounded-lg bg-[#F1F3F4]" />
              </div>
            ) : recentEvents.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-[#5F6368]">No scans, drafts, Google copies or WhatsApp feedback recorded for this brand yet.</p>
            ) : (
              <div className="divide-y divide-[#E8EAED]">
                {recentEvents.map((ev) => (
                  <EventRow
                    key={ev.id}
                    type={ev.type}
                    label={EVENT_LABELS[ev.type]}
                    title=""
                    rating={ev.rating}
                    time={formatDateTime(ev.created_at)}
                    isoTime={ev.created_at}
                  />
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}