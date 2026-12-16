'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Eye,
  IndianRupee,
  LogOut,
  Mail,
  MapPin,
  Menu,
  QrCode,
  Search,
  Settings2,
  Tag,
  Users,
  X,
} from 'lucide-react';
import QrStudioModal from '@/components/QrStudioModal';
import SuperAdminBrandDrawer from '@/components/SuperAdminBrandDrawer';
import { BizReviewsIcon } from '@/components/BizReviewsLogo';
import { GoogleIcon, WhatsAppIcon } from '@/components/BrandIcons';
import {
  Avatar,
  EventRow,
  IconTile,
  KindIcon,
  LiveBadge,
  Metric,
  OutcomeSplit,
  Panel,
  Pill,
  UsageMeter,
  cx,
  pctOf,
  planTone,
  ui,
} from '@/components/DashboardUi';
import { formatInrFromPaise } from '@/lib/billing';
import { escapeCsvCell } from '@/lib/csv';
import {
  EVENT_LABELS,
  formatDateShort,
  formatDateTime,
  formatRate,
  getBrandInitials,
  getPlanBadgeMeta,
} from '@/lib/super-admin-ui';
import type { StoreWithStats, SuperAdminSnapshot } from '@/lib/types';

type SortOption = 'newest' | 'active' | 'scans' | 'suggest' | 'copy' | 'whatsapp' | 'quota';
type BillingFilterOption = 'all' | 'active' | 'comped' | 'expired' | 'unpaid';

const filterInputClass =
  'w-full rounded-lg border border-[#DADCE0] bg-white px-3 py-2 text-xs text-[#202124] placeholder:text-[#80868B] focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20';

export default function SuperAdminClient({
  initialSnapshot,
  currentAdminEmail,
}: {
  initialSnapshot: SuperAdminSnapshot;
  currentAdminEmail: string;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SuperAdminSnapshot>(initialSnapshot);
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'realtime' | 'sync' | 'reconnecting'>('connecting');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState<'all' | 'google' | 'email'>('all');
  const [storeFilter, setStoreFilter] = useState<'all' | 'with_store' | 'no_store'>('all');
  const [billingFilter, setBillingFilter] = useState<BillingFilterOption>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [qrStudioStore, setQrStudioStore] = useState<StoreWithStats | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [quotaModalStore, setQuotaModalStore] = useState<StoreWithStats | null>(null);
  const [quotaInput, setQuotaInput] = useState('500');
  const [isSavingAction, setIsSavingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const source = new EventSource('/api/super-admin/realtime');

    source.addEventListener('status', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { realtime?: boolean };
        setLiveStatus(data.realtime ? 'realtime' : 'sync');
      } catch {
        setLiveStatus('sync');
      }
    });

    source.addEventListener('snapshot', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as SuperAdminSnapshot;
        if (data && data.overview && Array.isArray(data.brands)) {
          setSnapshot(data);
        }
      } catch {
        // ignore invalid SSE frame
      }
    });

    source.onerror = () => {
      setLiveStatus('reconnecting');
      void fetch('/api/super-admin/overview', { cache: 'no-store' })
        .then((res) => {
          if (res.status === 401) {
            source.close();
            router.push('/login');
          } else if (res.status === 403) {
            source.close();
            router.push('/admin');
          }
        })
        .catch(() => { });
    };

    return () => {
      source.close();
    };
  }, [router]);

  const brandsWithoutStore = useMemo(
    () => snapshot.brands.filter((b) => b.store === null),
    [snapshot.brands]
  );

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = snapshot.brands.filter(({ profile, store }) => {
      const cat = (store?.category || profile.brand_category || 'Uncategorized').trim();
      const loc = (store?.city || profile.city || 'Location not set').trim();

      if (categoryFilter !== 'all' && cat.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (locationFilter !== 'all' && loc.toLowerCase() !== locationFilter.toLowerCase()) {
        return false;
      }
      if (providerFilter !== 'all' && profile.auth_provider !== providerFilter) {
        return false;
      }
      if (storeFilter === 'with_store' && !store) return false;
      if (storeFilter === 'no_store' && store) return false;
      if (billingFilter !== 'all') {
        const meta = getPlanBadgeMeta(profile, profile.role === 'superadmin');
        if (billingFilter === 'active' && meta.state.status !== 'active') return false;
        if (billingFilter === 'comped' && meta.state.status !== 'comped') return false;
        if (billingFilter === 'expired' && !meta.state.isExpired) return false;
        if (
          billingFilter === 'unpaid' &&
          (meta.state.status !== 'unpaid' && meta.state.status !== 'cancelled')
        ) {
          return false;
        }
      }

      if (q.length > 0) {
        const haystack = [
          profile.brand_name ?? '',
          profile.full_name ?? '',
          profile.email,
          cat,
          loc,
          profile.country ?? '',
          store?.name ?? '',
          store?.slug ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'active') {
        const aTotal =
          (a.store?.scans_30d ?? 0) +
          (a.store?.suggestions_30d ?? 0) +
          (a.store?.copies_30d ?? 0) +
          (a.store?.whatsapp_30d ?? 0);
        const bTotal =
          (b.store?.scans_30d ?? 0) +
          (b.store?.suggestions_30d ?? 0) +
          (b.store?.copies_30d ?? 0) +
          (b.store?.whatsapp_30d ?? 0);
        return bTotal - aTotal;
      }
      if (sortBy === 'scans') {
        return (b.store?.scans_30d ?? 0) - (a.store?.scans_30d ?? 0);
      }
      if (sortBy === 'suggest') {
        return (b.store?.suggestions_30d ?? 0) - (a.store?.suggestions_30d ?? 0);
      }
      if (sortBy === 'copy') {
        return (b.store?.copies_30d ?? 0) - (a.store?.copies_30d ?? 0);
      }
      if (sortBy === 'whatsapp') {
        return (b.store?.whatsapp_30d ?? 0) - (a.store?.whatsapp_30d ?? 0);
      }
      if (sortBy === 'quota') {
        const aPct =
          a.store && a.store.monthly_quota > 0
            ? a.store.suggestions_this_month / a.store.monthly_quota
            : -1;
        const bPct =
          b.store && b.store.monthly_quota > 0
            ? b.store.suggestions_this_month / b.store.monthly_quota
            : -1;
        return bPct - aPct;
      }
      return new Date(b.profile.created_at).getTime() - new Date(a.profile.created_at).getTime();
    });
  }, [snapshot.brands, search, categoryFilter, locationFilter, providerFilter, storeFilter, billingFilter, sortBy]);

  const topActiveBrands = useMemo(() => {
    return [...snapshot.brands]
      .filter((row) => row.store !== null)
      .map((row) => {
        const st = row.store!;
        return {
          row,
          total30d: st.scans_30d + st.suggestions_30d + st.copies_30d + st.whatsapp_30d,
        };
      })
      .sort((a, b) => b.total30d - a.total30d)
      .slice(0, 4);
  }, [snapshot.brands]);

  const ownerProfileByStoreId = useMemo(() => {
    const map = new Map<string, string>();
    for (const { profile, store } of snapshot.brands) {
      if (store) map.set(store.id, profile.id);
    }
    return map;
  }, [snapshot.brands]);

  const drawerNavList = useMemo(() => {
    if (!selectedProfileId) return [];
    const inFiltered = filteredBrands.some((b) => b.profile.id === selectedProfileId);
    return inFiltered ? filteredBrands : snapshot.brands;
  }, [selectedProfileId, filteredBrands, snapshot.brands]);

  const selectedDrawerIndex = useMemo(() => {
    if (!selectedProfileId) return -1;
    return drawerNavList.findIndex((b) => b.profile.id === selectedProfileId);
  }, [drawerNavList, selectedProfileId]);

  const selectedBrandRow = selectedDrawerIndex >= 0 ? drawerNavList[selectedDrawerIndex] : null;

  async function refreshOverview() {
    const res = await fetch('/api/super-admin/overview', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as SuperAdminSnapshot;
      setSnapshot(data);
    }
  }

  function openQuotaModal(store: StoreWithStats) {
    setQuotaModalStore(store);
    setQuotaInput(String(store.monthly_quota));
    setActionError(null);
  }

  async function handleSaveQuota(e: FormEvent) {
    e.preventDefault();
    if (!quotaModalStore) return;
    setActionError(null);
    setIsSavingAction(true);

    try {
      const res = await fetch(`/api/super-admin/stores/${quotaModalStore.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthly_quota: Number(quotaInput) }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'Could not update monthly quota.');
        return;
      }
      await refreshOverview();
      setActionNotice(`Updated monthly quota for "${quotaModalStore.name}".`);
      setQuotaModalStore(null);
    } catch {
      setActionError('Network error while saving quota.');
    } finally {
      setIsSavingAction(false);
    }
  }

  async function handleAssignStoreOwner(store: StoreWithStats, ownerId: string) {
    if (!ownerId) return;
    setActionError(null);
    setIsSavingAction(true);
    try {
      const res = await fetch(`/api/super-admin/stores/${store.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner_id: ownerId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || 'Failed to assign store owner.');
        return;
      }
      await refreshOverview();
      setActionNotice(`Assigned "${store.name}" successfully.`);
    } catch {
      setActionError('Network error while assigning owner.');
    } finally {
      setIsSavingAction(false);
    }
  }

  function handleExportCsv() {
    const header = [
      'Brand Name',
      'Owner Name',
      'Email',
      'Auth Provider',
      'Role',
      'Plan Status',
      'Plan Tier',
      'Plan Expires At',
      'Brand Category',
      'City',
      'Country',
      'Store Name',
      'Store Slug',
      'Scans (30d)',
      'AI Drafts (30d)',
      'Google Copies (30d)',
      'WhatsApp (30d)',
      'Month Quota Used',
      'Month Quota Limit',
      'Joined At',
      'Last Active',
    ].map(escapeCsvCell);

    const rows = filteredBrands.map(({ profile, store }) => {
      const planMeta = getPlanBadgeMeta(profile, profile.role === 'superadmin');
      return [
        store?.name || profile.brand_name || '',
        profile.full_name || '',
        profile.email,
        profile.auth_provider,
        profile.role,
        planMeta.label,
        profile.plan_tier || '',
        profile.plan_expires_at || '',
        store?.category || profile.brand_category || '',
        store?.city || profile.city || '',
        profile.country || '',
        store?.name || '',
        store?.slug || '',
        store?.scans_30d ?? 0,
        store?.suggestions_30d ?? 0,
        store?.copies_30d ?? 0,
        store?.whatsapp_30d ?? 0,
        store?.suggestions_this_month ?? 0,
        store?.monthly_quota ?? 0,
        profile.created_at,
        profile.last_seen_at || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [header.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bizreviews-brands-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const { overview } = snapshot;
  const totalOutcomes30d = overview.copies30d + overview.whatsapp30d;
  const googleOutcomeShare =
    totalOutcomes30d > 0 ? Math.round((overview.copies30d / totalOutcomes30d) * 100) : 0;
  const whatsappOutcomeShare = totalOutcomes30d > 0 ? 100 - googleOutcomeShare : 0;

  const funnelBase = Math.max(1, overview.scans30d);
  const topCategoryCount = Math.max(1, snapshot.categoryBreakdown[0]?.count ?? 1);
  const topLocationCount = Math.max(1, snapshot.locationBreakdown[0]?.count ?? 1);

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    providerFilter !== 'all' ||
    storeFilter !== 'all' ||
    billingFilter !== 'all';

  return (
    <div className={ui.page}>
      {/* Top bar */}
      <header className={ui.header}>
        <div className={cx(ui.container, 'flex h-16 items-center justify-between gap-3')}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link href="/" aria-label="BizReviews home" className="shrink-0">
              <BizReviewsIcon size={34} />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold leading-tight">BizReviews Super Admin</h1>
              <p className="truncate text-xs text-[#5F6368]">{currentAdminEmail}</p>
            </div>
            <LiveBadge status={liveStatus} className="hidden sm:inline-flex" />
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <button type="button" onClick={handleExportCsv} className={cx(ui.btn, ui.btnGhost)}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <Link href="/admin" className={cx(ui.btn, ui.btnGhost)}>
              <ArrowLeft className="h-4 w-4" />
              My brand desk
            </Link>
            <button type="button" onClick={handleLogout} className={cx(ui.btn, ui.btnPrimary)}>
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close admin menu' : 'Open admin menu'}
            className={cx(ui.btn, ui.btnGhost, 'h-10 w-10 shrink-0 p-0 md:hidden')}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-2 border-t border-[#DADCE0] bg-white px-4 py-4 shadow-lg md:hidden">
            <LiveBadge status={liveStatus} className="mb-1 sm:hidden" />
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleExportCsv();
              }}
              className={cx(ui.btn, ui.btnGhost, 'w-full py-2.5')}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className={cx(ui.btn, ui.btnGhost, 'w-full py-2.5')}>
              <ArrowLeft className="h-4 w-4" />
              My brand desk
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void handleLogout();
              }}
              className={cx(ui.btn, ui.btnPrimary, 'w-full py-2.5')}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className={cx(ui.container, 'flex-1 space-y-6 py-8')}>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Platform overview</h2>
          <p className="mt-1 text-sm text-[#5F6368]">Brands, revenue and customer activity over the last 30 days.</p>
        </div>

        {/* Headline numbers */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            icon={<IconTile tone="green"><IndianRupee className="h-[18px] w-[18px]" /></IconTile>}
            label="Revenue"
            value={formatInrFromPaise(overview.totalRevenuePaise)}
            hint={`${overview.paidBrandsCount} paid · ${overview.compedBrandsCount} comped · ${overview.expiredBrandsCount} expired · ${overview.unpaidBrandsCount} unpaid`}
          />
          <Metric
            icon={<IconTile><Users className="h-[18px] w-[18px]" /></IconTile>}
            label="Brands"
            value={
              <>
                {overview.totalUsers}
                <span className="ml-1.5 text-sm font-medium text-[#5F6368]">{overview.activeBrands30d} active</span>
              </>
            }
            hint={`+${overview.newUsers7d} in 7 days · ${overview.googleSignups} Google / ${overview.emailSignups} email sign-ups`}
          />
          <Metric
            kind="scan"
            label="QR scans"
            value={
              <>
                {overview.scans30d}
                <span className="ml-1.5 text-sm font-medium text-[#5F6368]">→ {overview.suggestions30d} drafts</span>
              </>
            }
            hint={`${overview.suggestionsThisMonth} drafts generated this month`}
          />
          <div className={cx(ui.card, 'flex flex-col justify-between p-4 sm:p-5')}>
            <p className="text-[13px] font-medium text-[#5F6368]">Customer outcomes</p>
            <div className="my-3">
              <OutcomeSplit google={overview.copies30d} whatsapp={overview.whatsapp30d} />
            </div>
            {totalOutcomes30d === 0 && <p className="text-xs text-[#5F6368]">No outcomes in the last 30 days.</p>}
          </div>
        </section>

        {actionNotice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CEEAD6] bg-[#E6F4EA] px-4 py-3 text-sm font-medium text-[#137333]">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4" />{actionNotice}</span>
            <button type="button" onClick={() => setActionNotice(null)} aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </div>
        )}
        {actionError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F6C7C3] bg-[#FCE8E6] px-4 py-3 text-sm text-[#C5221F]">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </div>
        )}

        {/* Funnel + segments */}
        <section className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
          <Panel
            title="From scan to review"
            subtitle="What customers do after scanning the QR"
            action={<span className="text-xs text-[#5F6368]">Google copy rate {formatRate(overview.copies30d, overview.scans30d)}</span>}
          >
            <div className="space-y-4">
              {[
                { kind: 'scan' as const, label: 'QR scans opened', count: overview.scans30d, sub: 'All visits', bar: 'bg-[#BDC1C6]' },
                { kind: 'suggest' as const, label: 'AI drafts generated', count: overview.suggestions30d, sub: `${formatRate(overview.suggestions30d, overview.scans30d)} of scans`, bar: 'bg-[#8AB4F8]' },
                { kind: 'copy' as const, label: 'Google review copies (4–5★)', count: overview.copies30d, sub: `${formatRate(overview.copies30d, overview.suggestions30d)} of drafts`, bar: 'bg-[#1A73E8]' },
                { kind: 'whatsapp' as const, label: 'Private WhatsApp care (1–3★)', count: overview.whatsapp30d, sub: `${formatRate(overview.whatsapp30d, overview.scans30d)} of scans`, bar: 'bg-[#25D366]' },
              ].map((step) => (
                <div key={step.label} className="flex items-center gap-3">
                  <KindIcon kind={step.kind} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#202124]">{step.label}</span>
                      <span className="text-[#5F6368]"><strong className="text-sm text-[#202124]">{step.count}</strong> · {step.sub}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F1F3F4]">
                      <div
                        className={cx('h-full rounded-full transition-all', step.bar)}
                        style={{ width: `${step.count > 0 ? Math.max(4, Math.min(100, Math.round((step.count / funnelBase) * 100))) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {topActiveBrands.length > 0 && (
              <div className="mt-5 border-t border-[#E8EAED] pt-4">
                <p className="mb-2.5 text-xs font-semibold">Most active brands</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {topActiveBrands.map(({ row, total30d }) => {
                    const st = row.store!;
                    return (
                      <button
                        key={row.profile.id}
                        type="button"
                        onClick={() => setSelectedProfileId(row.profile.id)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E8EAED] px-3 py-2 text-left transition-colors hover:border-[#1A73E8]/50 hover:bg-[#F8FBFF]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">{st.name}</div>
                          <div className="truncate text-[11px] text-[#5F6368]">{st.scans_30d} scans · {st.copies_30d} Google · {st.whatsapp_30d} WhatsApp</div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#F1F3F4] px-2 py-0.5 text-[11px] font-bold tabular-nums">{total30d}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title="Segments"
            subtitle="Click to filter the brand list below"
            action={
              (categoryFilter !== 'all' || locationFilter !== 'all') && (
                <button type="button" onClick={() => { setCategoryFilter('all'); setLocationFilter('all'); }} className="text-xs font-semibold text-[#1A73E8] hover:underline underline-offset-4">
                  Clear
                </button>
              )
            }
          >
            <div className="space-y-5">
              {[
                { title: 'Brand types', icon: Tag, items: snapshot.categoryBreakdown, current: categoryFilter, set: setCategoryFilter, empty: 'No categories yet.' },
                { title: 'Locations', icon: MapPin, items: snapshot.locationBreakdown, current: locationFilter, set: setLocationFilter, empty: 'No cities yet.' },
              ].map(({ title, icon: Icon, items, current, set, empty }) => (
                <div key={title}>
                  <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5F6368]">
                    <Icon className="h-3.5 w-3.5" /> {title}
                  </p>
                  {items.length === 0 ? (
                    <p className="text-xs text-[#5F6368]">{empty}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {items.slice(0, 8).map((item) => {
                        const selected = current.toLowerCase() === item.label.toLowerCase();
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => set((prev) => (prev.toLowerCase() === item.label.toLowerCase() ? 'all' : item.label))}
                            className={cx(
                              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                              selected ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8]' : 'border-[#DADCE0] bg-white text-[#3C4043] hover:bg-[#F1F3F4]'
                            )}
                          >
                            {item.label}
                            <span className={cx('tabular-nums', selected ? 'text-[#1A73E8]' : 'text-[#5F6368]')}>{item.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Panel>
        </section>

        {/* Brand directory */}
        <Panel
          title={`Brands (${filteredBrands.length} of ${snapshot.brands.length})`}
          subtitle="Select a brand to see its profile, billing, 14-day chart and activity"
          action={
            hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch(''); setCategoryFilter('all'); setLocationFilter('all');
                  setProviderFilter('all'); setStoreFilter('all'); setBillingFilter('all');
                }}
                className="text-xs font-semibold text-[#1A73E8] hover:underline underline-offset-4"
              >
                Reset filters
              </button>
            )
          }
          flush
        >
          <div className="grid gap-2.5 border-b border-[#E8EAED] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6368]" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brand, owner, email, city..." className={cx('pl-9', filterInputClass)} />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by brand category" className={filterInputClass}>
              <option value="all">All brand types</option>
              {snapshot.categoryBreakdown.map((item) => <option key={item.label} value={item.label}>{item.label} ({item.count})</option>)}
            </select>
            <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} aria-label="Filter by location" className={filterInputClass}>
              <option value="all">All locations</option>
              {snapshot.locationBreakdown.map((item) => <option key={item.label} value={item.label}>{item.label} ({item.count})</option>)}
            </select>
            <select value={storeFilter} onChange={(e) => setStoreFilter(e.target.value as 'all' | 'with_store' | 'no_store')} aria-label="Filter by store status" className={filterInputClass}>
              <option value="all">All store statuses</option>
              <option value="with_store">Store active</option>
              <option value="no_store">Pending setup</option>
            </select>
            <select value={billingFilter} onChange={(e) => setBillingFilter(e.target.value as BillingFilterOption)} aria-label="Filter by billing plan" className={filterInputClass}>
              <option value="all">All plans</option>
              <option value="active">Paid active</option>
              <option value="comped">Comped</option>
              <option value="expired">Expired (locked)</option>
              <option value="unpaid">Unpaid (locked)</option>
            </select>
            <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value as 'all' | 'google' | 'email')} aria-label="Filter by auth provider" className={filterInputClass}>
              <option value="all">All sign-in methods</option>
              <option value="google">Google</option>
              <option value="email">Email</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)} aria-label="Sort brands" className={filterInputClass}>
              <option value="newest">Newest sign-ups</option>
              <option value="active">Most active (30d)</option>
              <option value="scans">Most scans</option>
              <option value="suggest">Most AI drafts</option>
              <option value="copy">Most Google copies</option>
              <option value="whatsapp">Most WhatsApp</option>
              <option value="quota">Highest quota %</option>
            </select>
          </div>

          {filteredBrands.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5F6368]">No brands match the current filters.</div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="divide-y divide-[#E8EAED] md:hidden">
                {filteredBrands.map(({ profile, store }) => {
                  const displayBrand = store?.name || profile.brand_name || 'Pending onboarding';
                  const planMeta = getPlanBadgeMeta(profile, profile.role === 'superadmin');
                  return (
                    <div key={profile.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" onClick={() => setSelectedProfileId(profile.id)} className="flex min-w-0 items-center gap-3 text-left">
                          <Avatar initials={getBrandInitials(displayBrand)} tint={store?.accent_color || undefined} />
                          <div className="min-w-0">
                            <div className="truncate font-bold">{displayBrand}</div>
                            <div className="truncate text-xs text-[#5F6368]">{profile.email}</div>
                          </div>
                        </button>
                        <Pill tone={planTone(planMeta.state.status)}>{planMeta.label}</Pill>
                      </div>
                      {store ? (
                        <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#F8F9FA] p-3 text-center text-xs">
                          <div><div className="text-[#5F6368]">Scans</div><div className="font-bold tabular-nums">{store.scans_30d}</div></div>
                          <div><div className="text-[#5F6368]">Drafts</div><div className="font-bold tabular-nums">{store.suggestions_30d}</div></div>
                          <div><div className="text-[#5F6368]">Google</div><div className="font-bold tabular-nums text-[#1A73E8]">{store.copies_30d}</div></div>
                          <div><div className="text-[#5F6368]">WhatsApp</div><div className="font-bold tabular-nums text-[#188038]">{store.whatsapp_30d}</div></div>
                        </div>
                      ) : (
                        <Pill tone="amber">Pending store</Pill>
                      )}
                      <button type="button" onClick={() => setSelectedProfileId(profile.id)} className={cx(ui.btn, ui.btnSoftBlue, 'w-full py-1.5 text-xs')}>
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E8EAED] bg-[#F8F9FA] text-xs font-semibold text-[#5F6368]">
                      <th className="px-5 py-3">Brand</th>
                      <th className="px-4 py-3">Type &amp; city</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Last 30 days</th>
                      <th className="px-4 py-3">AI quota</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EAED] text-sm">
                    {filteredBrands.map(({ profile, store }) => {
                      const displayBrand = store?.name || profile.brand_name || 'Pending onboarding';
                      const displayCategory = store?.category || profile.brand_category || 'Not set';
                      const displayCity = store?.city || profile.city || 'Not set';
                      const planMeta = getPlanBadgeMeta(profile, profile.role === 'superadmin');
                      const quotaPct = store ? pctOf(store.suggestions_this_month, store.monthly_quota) : 0;
                      return (
                        <tr key={profile.id} className="transition-colors hover:bg-[#F8F9FA]">
                          <td className="px-5 py-3.5 align-top">
                            <div className="flex items-start gap-3">
                              <Avatar initials={getBrandInitials(displayBrand)} tint={store?.accent_color || undefined} />
                              <div className="min-w-0">
                                <button type="button" onClick={() => setSelectedProfileId(profile.id)} className="text-left font-bold hover:text-[#1A73E8]">
                                  {displayBrand}
                                </button>
                                <div className="truncate text-xs text-[#5F6368]">{profile.full_name ? `${profile.full_name} · ` : ''}{profile.email}</div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <Pill>
                                    {profile.auth_provider === 'google' ? <GoogleIcon className="h-3 w-3" /> : <Mail className="h-3 w-3" />}
                                    {profile.auth_provider === 'google' ? 'Google' : 'Email'}
                                  </Pill>
                                  {profile.role === 'superadmin' && <Pill tone="blue">Super admin</Pill>}
                                  {!store && <Pill tone="amber">Pending store</Pill>}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <div className="font-semibold">{displayCategory}</div>
                            <div className="text-xs text-[#5F6368]">{displayCity}{profile.country ? `, ${profile.country}` : ''}</div>
                            <div className="mt-1 text-[11px] text-[#80868B]">Seen {formatDateTime(profile.last_seen_at)}</div>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <Pill tone={planTone(planMeta.state.status)}>{planMeta.label}</Pill>
                            <div className="mt-1 text-xs text-[#5F6368]">{planMeta.detail}</div>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            {store ? (
                              <div className="space-y-1.5 text-xs">
                                <div className="text-[#5F6368]"><strong className="text-[#202124]">{store.scans_30d}</strong> scans · <strong className="text-[#202124]">{store.suggestions_30d}</strong> drafts</div>
                                <div className="flex items-center gap-3">
                                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums"><GoogleIcon className="h-3.5 w-3.5" />{store.copies_30d}</span>
                                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#188038]"><WhatsAppIcon className="h-3.5 w-3.5" />{store.whatsapp_30d}</span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-[#5F6368]">No activity</span>
                            )}
                          </td>

                          <td className="min-w-[140px] px-4 py-3.5 align-top">
                            {store ? (
                              <div>
                                <div className="flex items-center justify-between text-xs tabular-nums">
                                  <span>{store.suggestions_this_month} / {store.monthly_quota}</span>
                                  <span className={quotaPct >= 90 ? 'font-semibold text-[#C5221F]' : 'text-[#5F6368]'}>{quotaPct}%</span>
                                </div>
                                <UsageMeter used={store.suggestions_this_month} limit={store.monthly_quota} className="mt-1.5" />
                              </div>
                            ) : (
                              <span className="text-xs text-[#5F6368]">—</span>
                            )}
                          </td>

                          <td className="px-5 py-3.5 align-top text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {store && (
                                <Link href={`/r/${store.slug}`} target="_blank" title={`/r/${store.slug}`} aria-label={`Open /r/${store.slug}`} className={cx(ui.btn, ui.btnGhost, 'p-1.5')}>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              )}
                              <button type="button" onClick={() => setSelectedProfileId(profile.id)} className={cx(ui.btn, ui.btnSoftBlue, 'px-2.5 py-1.5 text-xs')}>
                                <Eye className="h-3.5 w-3.5" /> Inspect
                              </button>
                              {store && (
                                <>
                                  <button type="button" onClick={() => openQuotaModal(store)} className={cx(ui.btn, ui.btnGhost, 'p-1.5')} title="Adjust monthly quota" aria-label={`Adjust quota for ${displayBrand}`}>
                                    <Settings2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button type="button" onClick={() => setQrStudioStore(store)} className={cx(ui.btn, ui.btnPrimary, 'p-1.5')} title="Preview / download QR" aria-label={`Open QR Studio for ${displayBrand}`}>
                                    <QrCode className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Panel>

        {/* Unassigned legacy stores */}
        {snapshot.unassignedStores.length > 0 && (
          <Panel
            title={`Unassigned stores (${snapshot.unassignedStores.length})`}
            subtitle="Existing stores stay live at their QR links. Assign them to a brand account that has no store yet."
            flush
          >
            <div className="divide-y divide-[#E8EAED]">
              {snapshot.unassignedStores.map((store) => (
                <div key={store.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-bold">{store.name}</span>
                      <Link href={`/r/${store.slug}`} target="_blank" className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-xs font-semibold text-[#1A73E8] hover:bg-[#D2E3FC]">
                        /r/{store.slug}<ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5F6368]">
                      {store.category}{store.city ? ` · ${store.city}` : ''} · {store.scans_30d} scans · {store.suggestions_30d} AI · {store.copies_30d} Google · {store.whatsapp_30d} WhatsApp (30d)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      defaultValue=""
                      disabled={isSavingAction || brandsWithoutStore.length === 0}
                      onChange={(e) => {
                        if (e.target.value) {
                          void handleAssignStoreOwner(store, e.target.value);
                          e.target.value = '';
                        }
                      }}
                      className={cx(filterInputClass, 'sm:w-64')}
                      aria-label={`Assign owner for ${store.name}`}
                    >
                      <option value="">{brandsWithoutStore.length === 0 ? 'No unlinked brand accounts' : 'Assign to brand account...'}</option>
                      {brandsWithoutStore.map(({ profile }) => (
                        <option key={profile.id} value={profile.id}>{profile.brand_name || profile.email} ({profile.email})</option>
                      ))}
                    </select>
                    <button type="button" onClick={() => openQuotaModal(store)} className={cx(ui.btn, ui.btnGhost, 'py-1.5 text-xs')}>
                      <Settings2 className="h-3.5 w-3.5" /> Quota ({store.monthly_quota})
                    </button>
                    <button type="button" onClick={() => setQrStudioStore(store)} className={cx(ui.btn, ui.btnPrimary, 'py-1.5 text-xs')}>
                      <QrCode className="h-3.5 w-3.5" /> QR Studio
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* Recent activity */}
        <Panel title="Recent platform activity" action={<span className="text-xs text-[#5F6368]">Latest {snapshot.recentEvents.length}</span>} flush>
          {snapshot.recentEvents.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[#5F6368]">No customer events recorded across the platform yet.</p>
          ) : (
            <div className="divide-y divide-[#E8EAED]">
              {snapshot.recentEvents.map((ev) => {
                const ownerId = ownerProfileByStoreId.get(ev.store_id);
                return (
                  <EventRow
                    key={ev.id}
                    type={ev.type}
                    label={EVENT_LABELS[ev.type]}
                    title={ev.store_name}
                    slug={ev.store_slug}
                    rating={ev.rating}
                    time={formatDateTime(ev.created_at)}
                    isoTime={ev.created_at}
                    onTitleClick={ownerId ? () => setSelectedProfileId(ownerId) : undefined}
                  />
                );
              })}
            </div>
          )}
        </Panel>
      </main>

      {/* Edit monthly quota */}
      {quotaModalStore && (
        <div className={ui.overlay} role="dialog" aria-modal="true">
          <div className={cx(ui.modal, 'max-w-sm p-6')}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">Monthly quota · {quotaModalStore.name}</h2>
              <button type="button" onClick={() => setQuotaModalStore(null)} className="rounded-lg p-1 text-[#5F6368] hover:bg-[#F1F3F4]" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuota} className="space-y-4">
              <div>
                <label htmlFor="quota-limit" className={ui.label}>Monthly AI draft limit (1 – 100,000)</label>
                <input id="quota-limit" type="number" min={1} max={100000} required value={quotaInput} onChange={(e) => setQuotaInput(e.target.value)} className={ui.input} />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setQuotaModalStore(null)} className={cx(ui.btn, ui.btnGhost)}>Cancel</button>
                <button type="submit" disabled={isSavingAction} className={cx(ui.btn, ui.btnPrimary)}>
                  {isSavingAction ? 'Saving...' : 'Update quota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedBrandRow && (
        <SuperAdminBrandDrawer
          brandRow={selectedBrandRow}
          currentIndex={selectedDrawerIndex}
          totalCount={drawerNavList.length}
          hasPrev={selectedDrawerIndex > 0}
          hasNext={selectedDrawerIndex < drawerNavList.length - 1}
          onPrev={() => {
            if (selectedDrawerIndex > 0) setSelectedProfileId(drawerNavList[selectedDrawerIndex - 1].profile.id);
          }}
          onNext={() => {
            if (selectedDrawerIndex < drawerNavList.length - 1) setSelectedProfileId(drawerNavList[selectedDrawerIndex + 1].profile.id);
          }}
          onClose={() => setSelectedProfileId(null)}
          onOpenQrStudio={(store) => setQrStudioStore(store)}
          onOpenQuotaModal={(store) => openQuotaModal(store)}
          unassignedStores={snapshot.unassignedStores}
          isSavingAction={isSavingAction}
          onAssignStore={handleAssignStoreOwner}
          onRefreshDashboard={refreshOverview}
        />
      )}

      {qrStudioStore && <QrStudioModal store={qrStudioStore} onClose={() => setQrStudioStore(null)} />}
    </div>
  );
}