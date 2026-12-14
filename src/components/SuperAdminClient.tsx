'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Eye,
  LogOut,
  MapPin,
  QrCode,
  Search,
  Settings2,
  Tag,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import QrStudioModal from '@/components/QrStudioModal';
import SuperAdminBrandDrawer from '@/components/SuperAdminBrandDrawer';
import { BizReviewsIcon } from '@/components/BizReviewsLogo';
import { escapeCsvCell } from '@/lib/csv';
import {
  EVENT_LABELS,
  formatDateShort,
  formatDateTime,
  formatRate,
  getBrandInitials,
  getEventBadgeClass,
  getQuotaProgress,
} from '@/lib/super-admin-ui';
import type { StoreWithStats, SuperAdminSnapshot } from '@/lib/types';

type SortOption = 'newest' | 'active' | 'scans' | 'suggest' | 'copy' | 'whatsapp' | 'quota';

const filterInputClass =
  'rounded-lg border border-[#DAD6C9] bg-white px-3 py-2 text-xs text-[#1C1B18] placeholder:text-[#8A867B] focus:outline-none focus:border-[#1C1B18] focus:ring-2 focus:ring-[#F5DE4B]/60';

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
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [qrStudioStore, setQrStudioStore] = useState<StoreWithStats | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [quotaModalStore, setQuotaModalStore] = useState<StoreWithStats | null>(null);
  const [quotaInput, setQuotaInput] = useState('500');
  const [isSavingAction, setIsSavingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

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
        .catch(() => {});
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
  }, [snapshot.brands, search, categoryFilter, locationFilter, providerFilter, storeFilter, sortBy]);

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

    const rows = filteredBrands.map(({ profile, store }) =>
      [
        store?.name || profile.brand_name || '',
        profile.full_name || '',
        profile.email,
        profile.auth_provider,
        profile.role,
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
        .join(',')
    );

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
    storeFilter !== 'all';

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FBFAF6] text-[#1C1B18] antialiased flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E7E4DA] bg-[#FBFAF6]/95 backdrop-blur">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" aria-label="BizReviews home" className="shrink-0">
              <BizReviewsIcon size={38} />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#1C1B18]">
                  BizReviews Super-Admin
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DA] bg-white px-2.5 py-0.5 text-[11px] font-mono text-[#1C1B18]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveStatus === 'reconnecting'
                        ? 'bg-amber-500'
                        : 'bg-[#1E8E4E] animate-pulse'
                    }`}
                  />
                  {liveStatus === 'realtime'
                    ? 'Live · Supabase'
                    : liveStatus === 'sync'
                      ? 'Auto-sync'
                      : liveStatus === 'reconnecting'
                        ? 'Reconnecting'
                        : 'Connecting'}
                </span>
              </div>
              <p className="text-xs text-[#6B675E] truncate">
                <span className="font-mono">{currentAdminEmail}</span> · Monitoring brands, categories, locations &amp; usage
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>My Brand Desk</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-6 sm:py-8 space-y-6">
        {/* Clean 4-Card KPI Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#EDD600] bg-[#FBF4C4] p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
              Registered Brands
            </p>
            <p className="mt-1.5 text-3xl font-extrabold tabular-nums text-[#1C1B18]">
              {overview.totalUsers}
            </p>
            <p className="mt-2 text-xs text-[#6B675E]">
              +{overview.newUsers7d} last 7d · {overview.googleSignups} Google / {overview.emailSignups} Email
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
              Active Workspaces (30d)
            </p>
            <p className="mt-1.5 text-3xl font-extrabold tabular-nums text-[#1C1B18]">
              {overview.activeBrands30d}
              <span className="ml-1.5 text-sm font-medium text-[#6B675E]">
                / {overview.totalStores} stores
              </span>
            </p>
            <p className="mt-2 text-xs text-[#6B675E]">
              {overview.onboardedUsers} completed onboarding
              {overview.unassignedStoresCount > 0
                ? ` · ${overview.unassignedStoresCount} legacy unassigned`
                : ''}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
              QR Scans &amp; AI Drafts (30d)
            </p>
            <p className="mt-1.5 text-3xl font-extrabold tabular-nums text-[#1C1B18]">
              {overview.scans30d}
              <span className="ml-2 text-sm font-medium text-[#6B675E]">
                → {overview.suggestions30d} drafts
              </span>
            </p>
            <p className="mt-2 text-xs text-[#6B675E]">
              {overview.suggestionsThisMonth} drafts generated this month
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E4DA] bg-[#F4F2EA] p-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#1E8E4E]">
                Customer Outcomes (30d)
              </p>
              <p className="mt-1.5 text-3xl font-extrabold tabular-nums text-[#1C1B18]">
                {overview.copies30d}{' '}
                <span className="text-sm font-semibold text-[#6B675E]">Google</span>
                <span className="mx-1.5 text-sm font-normal text-[#6B675E]">·</span>
                <span className="text-2xl font-bold text-[#1E8E4E]">{overview.whatsapp30d}</span>{' '}
                <span className="text-sm font-semibold text-[#1E8E4E]">WA</span>
              </p>
            </div>
            <div className="mt-3 space-y-1">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#E7E4DA]">
                <div className="bg-[#1C1B18]" style={{ width: `${googleOutcomeShare}%` }} />
                <div className="bg-[#1E8E4E]" style={{ width: `${whatsappOutcomeShare}%` }} />
              </div>
              <p className="text-[11px] text-[#6B675E]">
                {totalOutcomes30d > 0
                  ? `${googleOutcomeShare}% Google (4–5★) · ${whatsappOutcomeShare}% WhatsApp (1–3★)`
                  : 'No outcome conversions in the last 30 days'}
              </p>
            </div>
          </div>
        </section>

        {actionNotice && (
          <div className="flex items-center justify-between rounded-xl bg-[#FBF4C4] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#1C1B18]">
            <span>{actionNotice}</span>
            <button type="button" onClick={() => setActionNotice(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actionError && (
          <div className="flex items-center justify-between rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Usage Funnel & Market Breakdown */}
        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Left: Platform Usage Funnel + Top Active Brands */}
          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F5DE4B] text-[#1C1B18]">
                  <TrendingUp className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#1C1B18]">30-Day Platform Usage Funnel</h2>
                  <p className="text-xs text-[#6B675E]">Customer journey from QR scan to review outcome</p>
                </div>
              </div>
              <span className="text-xs font-mono text-[#6B675E]">
                Copy rate: {formatRate(overview.copies30d, overview.scans30d)}
              </span>
            </div>

            <div className="space-y-3">
              {[
                {
                  label: '1. QR Scans Opened',
                  count: overview.scans30d,
                  pct: overview.scans30d > 0 ? 100 : 0,
                  sub: 'Baseline traffic',
                  barClass: 'bg-[#1C1B18]',
                },
                {
                  label: '2. AI Drafts Generated',
                  count: overview.suggestions30d,
                  pct: Math.min(100, Math.round((overview.suggestions30d / funnelBase) * 100)),
                  sub: `${formatRate(overview.suggestions30d, overview.scans30d)} of scans`,
                  barClass: 'bg-[#6B675E]',
                },
                {
                  label: '3. Google Review Copies (4–5★)',
                  count: overview.copies30d,
                  pct: Math.min(100, Math.round((overview.copies30d / funnelBase) * 100)),
                  sub: `${formatRate(overview.copies30d, overview.suggestions30d)} of drafts`,
                  barClass: 'bg-[#EDD600]',
                },
                {
                  label: '4. Private WhatsApp Care (1–3★)',
                  count: overview.whatsapp30d,
                  pct: Math.min(100, Math.round((overview.whatsapp30d / funnelBase) * 100)),
                  sub: `${formatRate(overview.whatsapp30d, overview.scans30d)} of scans`,
                  barClass: 'bg-[#1E8E4E]',
                },
              ].map((step) => (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1C1B18]">{step.label}</span>
                    <span className="font-mono text-[#6B675E]">
                      <strong className="text-[#1C1B18]">{step.count}</strong> · {step.sub}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F2EA]">
                    <div
                      className={`h-full rounded-full transition-all ${step.barClass}`}
                      style={{ width: `${step.count > 0 ? Math.max(4, step.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {topActiveBrands.length > 0 && (
              <div className="border-t border-[#E7E4DA] pt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1C1B18]">Most Active Customers (30d)</span>
                  <span className="text-[#6B675E]">Click a brand to inspect profile</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {topActiveBrands.map(({ row, total30d }) => {
                    const st = row.store!;
                    return (
                      <button
                        key={row.profile.id}
                        type="button"
                        onClick={() => setSelectedProfileId(row.profile.id)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] px-3 py-2 text-left transition-colors hover:border-[#EDD600] hover:bg-[#FBF4C4]/60"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#1C1B18]">{st.name}</div>
                          <div className="truncate text-[11px] text-[#6B675E]">
                            {st.scans_30d} scans · {st.copies_30d} Google · {st.whatsapp_30d} WA
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-[#E7E4DA] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1C1B18]">
                          {total30d}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Compact Categories & Cities Breakdown */}
          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-6 space-y-5">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {/* Brand Types */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5DE4B] text-[#1C1B18]">
                      <Tag className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-sm font-bold text-[#1C1B18]">Brand Types</h2>
                  </div>
                  {categoryFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className="text-[11px] font-semibold text-[#1C1B18] underline underline-offset-4"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {snapshot.categoryBreakdown.length === 0 ? (
                  <p className="text-xs text-[#6B675E]">No categories yet.</p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.categoryBreakdown.slice(0, 6).map((item) => {
                      const selected = categoryFilter.toLowerCase() === item.label.toLowerCase();
                      const widthPct = Math.max(8, Math.round((item.count / topCategoryCount) * 100));
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() =>
                            setCategoryFilter((prev) =>
                              prev.toLowerCase() === item.label.toLowerCase() ? 'all' : item.label
                            )
                          }
                          className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                            selected
                              ? 'border-[#1C1B18] bg-[#FBF4C4]'
                              : 'border-[#E7E4DA] bg-[#FBFAF6] hover:bg-[#F4F2EA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-semibold text-[#1C1B18]">{item.label}</span>
                            <span className="font-mono font-bold text-[#1C1B18]">{item.count}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E4DA]">
                            <div
                              className={`h-full rounded-full ${selected ? 'bg-[#1C1B18]' : 'bg-[#6B675E]'}`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Cities */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5DE4B] text-[#1C1B18]">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-sm font-bold text-[#1C1B18]">Locations</h2>
                  </div>
                  {locationFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setLocationFilter('all')}
                      className="text-[11px] font-semibold text-[#1C1B18] underline underline-offset-4"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {snapshot.locationBreakdown.length === 0 ? (
                  <p className="text-xs text-[#6B675E]">No cities yet.</p>
                ) : (
                  <div className="space-y-2">
                    {snapshot.locationBreakdown.slice(0, 6).map((item) => {
                      const selected = locationFilter.toLowerCase() === item.label.toLowerCase();
                      const widthPct = Math.max(8, Math.round((item.count / topLocationCount) * 100));
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() =>
                            setLocationFilter((prev) =>
                              prev.toLowerCase() === item.label.toLowerCase() ? 'all' : item.label
                            )
                          }
                          className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                            selected
                              ? 'border-[#1C1B18] bg-[#FBF4C4]'
                              : 'border-[#E7E4DA] bg-[#FBFAF6] hover:bg-[#F4F2EA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-semibold text-[#1C1B18]">{item.label}</span>
                            <span className="font-mono font-bold text-[#1C1B18]">{item.count}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E4DA]">
                            <div
                              className={`h-full rounded-full ${selected ? 'bg-[#1C1B18]' : 'bg-[#6B675E]'}`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Registered Brand Users Directory */}
        <section className="rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_18px_40px_-28px_rgba(28,27,24,0.14)] overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#E7E4DA] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6B675E]" />
                <div>
                  <h2 className="text-sm font-bold text-[#1C1B18]">
                    Customer Profiles &amp; Usage ({filteredBrands.length} of {snapshot.brands.length})
                  </h2>
                  <p className="text-xs text-[#6B675E]">
                    Select any customer to inspect full profile, store setup, 14-day chart, and individual activity.
                  </p>
                </div>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setLocationFilter('all');
                    setProviderFilter('all');
                    setStoreFilter('all');
                  }}
                  className="text-xs font-semibold text-[#1C1B18] underline underline-offset-4 hover:opacity-75"
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search brand, owner, email, city, slug..."
                  className={`w-full pl-9 ${filterInputClass}`}
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by brand category"
                className={filterInputClass}
              >
                <option value="all">All Brand Types</option>
                {snapshot.categoryBreakdown.map((item) => (
                  <option key={item.label} value={item.label}>
                    {item.label} ({item.count})
                  </option>
                ))}
              </select>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className={filterInputClass}
              >
                <option value="all">All Locations</option>
                {snapshot.locationBreakdown.map((item) => (
                  <option key={item.label} value={item.label}>
                    {item.label} ({item.count})
                  </option>
                ))}
              </select>

              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value as 'all' | 'with_store' | 'no_store')}
                aria-label="Filter by store status"
                className={filterInputClass}
              >
                <option value="all">All Store Statuses</option>
                <option value="with_store">Store Active</option>
                <option value="no_store">Pending Setup</option>
              </select>

              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as 'all' | 'google' | 'email')}
                aria-label="Filter by auth provider"
                className={filterInputClass}
              >
                <option value="all">All Auth Methods</option>
                <option value="google">Google Sign-in</option>
                <option value="email">Email Sign-up</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort brands"
                className={filterInputClass}
              >
                <option value="newest">Sort: Newest Signups</option>
                <option value="active">Sort: Most Active (30d)</option>
                <option value="scans">Sort: Most Scans</option>
                <option value="suggest">Sort: Most AI Drafts</option>
                <option value="copy">Sort: Most Google Copies</option>
                <option value="whatsapp">Sort: Most WhatsApp</option>
                <option value="quota">Sort: Highest Quota %</option>
              </select>
            </div>
          </div>

          {filteredBrands.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B675E]">
              No brand accounts match the current filters.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-[#E7E4DA]">
                {filteredBrands.map(({ profile, store }) => {
                  const displayBrand = store?.name || profile.brand_name || 'Pending Onboarding';
                  const displayCategory = store?.category || profile.brand_category || 'Not set';
                  const displayCity = store?.city || profile.city || 'Not set';
                  const quotaInfo = store
                    ? getQuotaProgress(store.suggestions_this_month, store.monthly_quota)
                    : null;

                  return (
                    <div key={profile.id} className="p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedProfileId(profile.id)}
                          className="flex items-center gap-3 min-w-0 text-left"
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E7E4DA] text-xs font-extrabold text-[#1C1B18]"
                            style={{
                              backgroundColor: store?.accent_color
                                ? `${store.accent_color}26`
                                : '#FBF4C4',
                            }}
                          >
                            {getBrandInitials(displayBrand)}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[#1C1B18] truncate">{displayBrand}</div>
                            <div className="text-xs text-[#6B675E] truncate">{profile.email}</div>
                            <div className="text-[11px] text-[#6B675E]">
                              {displayCategory} · {displayCity}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProfileId(profile.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#EDD600] bg-[#FBF4C4] px-2.5 py-1.5 text-xs font-semibold text-[#1C1B18] shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </button>
                      </div>

                      {store && (
                        <div className="space-y-2 rounded-xl border border-[#E7E4DA] bg-[#FBFAF6] p-3">
                          <div className="grid grid-cols-4 gap-2 text-center text-xs">
                            <div>
                              <div className="text-[10px] font-mono uppercase text-[#6B675E]">Scans</div>
                              <div className="font-bold tabular-nums text-[#1C1B18]">{store.scans_30d}</div>
                            </div>
                            <div>
                              <div className="text-[10px] font-mono uppercase text-[#6B675E]">Drafts</div>
                              <div className="font-bold tabular-nums text-[#1C1B18]">{store.suggestions_30d}</div>
                            </div>
                            <div>
                              <div className="text-[10px] font-mono uppercase text-[#6B675E]">Google</div>
                              <div className="font-bold tabular-nums text-[#1C1B18]">{store.copies_30d}</div>
                            </div>
                            <div>
                              <div className="text-[10px] font-mono uppercase text-[#1E8E4E]">WA</div>
                              <div className="font-bold tabular-nums text-[#1E8E4E]">{store.whatsapp_30d}</div>
                            </div>
                          </div>
                          {quotaInfo && (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-mono text-[#6B675E]">
                                <span>Quota</span>
                                <span>
                                  {store.suggestions_this_month}/{store.monthly_quota} ({quotaInfo.pct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E4DA]">
                                <div className={`h-full rounded-full ${quotaInfo.barClass}`} style={{ width: `${quotaInfo.pct}%` }} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Clean 6-Column Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E4DA] bg-[#F4F2EA] text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
                      <th className="py-3.5 px-5">Customer / Brand</th>
                      <th className="py-3.5 px-4">Type &amp; City</th>
                      <th className="py-3.5 px-4">30-Day Usage</th>
                      <th className="py-3.5 px-4">Month Quota</th>
                      <th className="py-3.5 px-4">Store &amp; Activity</th>
                      <th className="py-3.5 px-5 text-right">Profile &amp; Tools</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E4DA] text-xs sm:text-sm">
                    {filteredBrands.map(({ profile, store }) => {
                      const displayBrand = store?.name || profile.brand_name || 'Pending Onboarding';
                      const displayCategory = store?.category || profile.brand_category || 'Not set';
                      const displayCity = store?.city || profile.city || 'Not set';
                      const quotaInfo = store
                        ? getQuotaProgress(store.suggestions_this_month, store.monthly_quota)
                        : null;

                      return (
                        <tr key={profile.id} className="hover:bg-[#FBFAF6] transition-colors">
                          <td className="py-4 px-5 align-top">
                            <div className="flex items-start gap-3">
                              <span
                                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7E4DA] text-xs font-extrabold text-[#1C1B18]"
                                style={{
                                  backgroundColor: store?.accent_color
                                    ? `${store.accent_color}26`
                                    : '#FBF4C4',
                                }}
                              >
                                {getBrandInitials(displayBrand)}
                              </span>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setSelectedProfileId(profile.id)}
                                  className="font-bold text-[#1C1B18] hover:underline underline-offset-4 text-left"
                                >
                                  {displayBrand}
                                </button>
                                <div className="text-xs text-[#6B675E] truncate">
                                  {profile.full_name ? `${profile.full_name} · ` : ''}
                                  <span className="font-mono">{profile.email}</span>
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-mono uppercase border ${
                                      profile.auth_provider === 'google'
                                        ? 'bg-[#FBF4C4] border-[#EDD600] text-[#1C1B18]'
                                        : 'bg-[#F4F2EA] border-[#E7E4DA] text-[#6B675E]'
                                    }`}
                                  >
                                    {profile.auth_provider}
                                  </span>
                                  {profile.role === 'superadmin' && (
                                    <span className="rounded-full px-2 py-0.5 text-[10px] font-mono uppercase bg-[#1C1B18] text-white">
                                      superadmin
                                    </span>
                                  )}
                                  {!store && (
                                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-amber-50 border border-amber-200 text-amber-800">
                                      Pending store
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4 align-top">
                            <div className="font-semibold text-[#1C1B18]">{displayCategory}</div>
                            <div className="text-xs text-[#6B675E]">
                              {displayCity}
                              {profile.country ? `, ${profile.country}` : ''}
                            </div>
                          </td>

                          <td className="py-4 px-4 align-top">
                            {store ? (
                              <div className="space-y-1.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2 font-mono text-[#1C1B18]">
                                  <span>
                                    <strong>{store.scans_30d}</strong> scans
                                  </span>
                                  <span className="text-[#DAD6C9]">·</span>
                                  <span>
                                    <strong>{store.suggestions_30d}</strong> drafts
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md bg-[#FBF4C4] border border-[#EDD600] px-2 py-0.5 text-[11px] font-semibold text-[#1C1B18] tabular-nums">
                                    {store.copies_30d} Google
                                  </span>
                                  <span className="rounded-md bg-[#1E8E4E]/10 border border-[#1E8E4E]/25 px-2 py-0.5 text-[11px] font-semibold text-[#1E8E4E] tabular-nums">
                                    {store.whatsapp_30d} WA
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-[#6B675E]">No store activity</span>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top min-w-[140px]">
                            {store && quotaInfo ? (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                                  <span className="text-[#1C1B18]">
                                    {store.suggestions_this_month} / {store.monthly_quota}
                                  </span>
                                  <span className={quotaInfo.labelClass}>{quotaInfo.pct}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4F2EA] border border-[#E7E4DA]">
                                  <div
                                    className={`h-full rounded-full transition-all ${quotaInfo.barClass}`}
                                    style={{ width: `${quotaInfo.pct}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-[#6B675E]">—</span>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top space-y-1 text-xs">
                            {store ? (
                              <Link
                                href={`/r/${store.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded-full bg-[#FBF4C4] border border-[#EDD600] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1C1B18] hover:bg-[#F5DE4B] transition-colors"
                              >
                                /r/{store.slug}
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            ) : (
                              <span className="text-[#6B675E]">No link</span>
                            )}
                            <div className="text-[11px] text-[#6B675E]">
                              Joined {formatDateShort(profile.created_at)}
                            </div>
                            <div className="text-[11px] font-mono text-[#6B675E]">
                              Seen {formatDateTime(profile.last_seen_at)}
                            </div>
                          </td>

                          <td className="py-4 px-5 align-top text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedProfileId(profile.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EDD600] bg-[#FBF4C4] hover:bg-[#F5DE4B] px-2.5 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Inspect
                              </button>
                              {store && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openQuotaModal(store)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] p-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
                                    title="Adjust monthly quota"
                                    aria-label={`Adjust quota for ${displayBrand}`}
                                  >
                                    <Settings2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setQrStudioStore(store)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] p-1.5 text-xs font-semibold text-white transition-colors"
                                    title="Preview / download QR"
                                    aria-label={`Open QR Studio for ${displayBrand}`}
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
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
        </section>

        {/* Unassigned Legacy Stores */}
        {snapshot.unassignedStores.length > 0 && (
          <section className="rounded-2xl border border-[#E7E4DA] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7E4DA] bg-[#F4F2EA]">
              <h2 className="text-sm font-bold text-[#1C1B18]">
                Unassigned / Legacy Stores ({snapshot.unassignedStores.length})
              </h2>
              <p className="text-xs text-[#6B675E]">
                Pre-existing stores remain live at their QR links and can be assigned to any registered brand without a store.
              </p>
            </div>
            <div className="divide-y divide-[#E7E4DA]">
              {snapshot.unassignedStores.map((store) => (
                <div
                  key={store.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm hover:bg-[#FBFAF6] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-[#1C1B18]">{store.name}</span>
                      <Link
                        href={`/r/${store.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#1C1B18] underline underline-offset-4 hover:opacity-75"
                      >
                        /r/{store.slug}
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="text-xs text-[#6B675E]">
                      {store.category}
                      {store.city ? ` · ${store.city}` : ''}
                      {' · '}
                      30d: {store.scans_30d} scans · {store.suggestions_30d} AI · {store.copies_30d} Google · {store.whatsapp_30d} WA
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
                      className={filterInputClass}
                      aria-label={`Assign owner for ${store.name}`}
                    >
                      <option value="">
                        {brandsWithoutStore.length === 0
                          ? 'No unlinked brand accounts'
                          : 'Assign to brand account...'}
                      </option>
                      {brandsWithoutStore.map(({ profile }) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.brand_name || profile.email} ({profile.email})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openQuotaModal(store)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3.5 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Quota ({store.monthly_quota})
                    </button>

                    <button
                      type="button"
                      onClick={() => setQrStudioStore(store)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      QR Studio
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Global Activity */}
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <h2 className="text-sm font-bold text-[#1C1B18]">Recent Platform Activity</h2>
            <span className="text-xs font-mono text-[#6B675E]">Latest {snapshot.recentEvents.length}</span>
          </div>
          {snapshot.recentEvents.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E4DA] bg-white px-6 py-7 text-sm text-[#6B675E]">
              No customer events recorded across the platform yet.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E7E4DA] bg-white divide-y divide-[#E7E4DA] overflow-hidden">
              {snapshot.recentEvents.map((ev) => {
                const ownerId = ownerProfileByStoreId.get(ev.store_id);
                return (
                  <div
                    key={ev.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm hover:bg-[#FBFAF6] transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${getEventBadgeClass(
                          ev.type
                        )}`}
                      >
                        {EVENT_LABELS[ev.type]}
                      </span>
                      {ownerId ? (
                        <button
                          type="button"
                          onClick={() => setSelectedProfileId(ownerId)}
                          className="font-semibold text-[#1C1B18] hover:underline underline-offset-4"
                        >
                          {ev.store_name}
                        </button>
                      ) : (
                        <span className="font-semibold text-[#1C1B18]">{ev.store_name}</span>
                      )}
                      {ev.store_slug && (
                        <span className="text-xs font-mono text-[#6B675E]">/r/{ev.store_slug}</span>
                      )}
                      {ev.rating !== null && (
                        <span className="text-xs font-mono bg-[#FBF4C4] border border-[#EDD600] rounded-full px-2 py-0.5 text-[#1C1B18]">
                          {ev.rating}/5★
                        </span>
                      )}
                    </div>
                    <time dateTime={ev.created_at} suppressHydrationWarning className="text-xs font-mono text-[#6B675E]">
                      {formatDateTime(ev.created_at)}
                    </time>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Edit Monthly Quota Modal */}
      {quotaModalStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E7E4DA] shadow-[0_24px_60px_-20px_rgba(28,27,24,0.28)] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#1C1B18]">
                Monthly Quota · {quotaModalStore.name}
              </h2>
              <button
                type="button"
                onClick={() => setQuotaModalStore(null)}
                className="rounded-lg p-1 text-[#6B675E] hover:bg-[#F4F2EA] hover:text-[#1C1B18]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuota} className="space-y-4">
              <div>
                <label htmlFor="quota-limit" className="block text-xs font-semibold text-[#1C1B18] mb-1">
                  Monthly AI Draft Limit (1 – 100,000)
                </label>
                <input
                  id="quota-limit"
                  type="number"
                  min={1}
                  max={100000}
                  required
                  value={quotaInput}
                  onChange={(e) => setQuotaInput(e.target.value)}
                  className="w-full rounded-lg border border-[#DAD6C9] bg-white px-3.5 py-2.5 text-sm text-[#1C1B18] focus:outline-none focus:border-[#1C1B18] focus:ring-2 focus:ring-[#F5DE4B]/60"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuotaModalStore(null)}
                  className="rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-xs font-semibold text-[#1C1B18] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAction}
                  className="rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {isSavingAction ? 'Saving...' : 'Update Quota'}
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
            if (selectedDrawerIndex > 0) {
              setSelectedProfileId(drawerNavList[selectedDrawerIndex - 1].profile.id);
            }
          }}
          onNext={() => {
            if (selectedDrawerIndex < drawerNavList.length - 1) {
              setSelectedProfileId(drawerNavList[selectedDrawerIndex + 1].profile.id);
            }
          }}
          onClose={() => setSelectedProfileId(null)}
          onOpenQrStudio={(store) => setQrStudioStore(store)}
          onOpenQuotaModal={(store) => openQuotaModal(store)}
          unassignedStores={snapshot.unassignedStores}
          isSavingAction={isSavingAction}
          onAssignStore={handleAssignStoreOwner}
        />
      )}

      {qrStudioStore && (
        <QrStudioModal
          store={qrStudioStore}
          onClose={() => setQrStudioStore(null)}
        />
      )}
    </div>
  );
}
