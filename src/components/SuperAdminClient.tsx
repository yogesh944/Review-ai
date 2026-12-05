'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  LogOut,
  MapPin,
  QrCode,
  Search,
  Settings2,
  Tag,
  Users,
  X,
} from 'lucide-react';
import QrStudioModal from '@/components/QrStudioModal';
import { BizReviewsIcon } from '@/components/BizReviewsLogo';
import { escapeCsvCell } from '@/lib/csv';
import type { EventType, StoreWithStats, SuperAdminSnapshot } from '@/lib/types';

type SortOption = 'newest' | 'scans' | 'suggest' | 'copy' | 'whatsapp';

const EVENT_LABELS: Record<EventType, string> = {
  scan: 'QR Scan',
  suggest: 'Draft Generated',
  copy: 'Google Copy',
  whatsapp: 'WhatsApp Feedback',
};

const glass =
  'border border-white/75 bg-white/75 backdrop-blur-xl shadow-[0_18px_50px_-24px_rgba(133,108,0,0.28)]';

const filterInputClass =
  'rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#D4BE00] focus:ring-2 focus:ring-[#EDD600]/35';

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(iso: string | null | undefined): string {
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
      return new Date(b.profile.created_at).getTime() - new Date(a.profile.created_at).getTime();
    });
  }, [snapshot.brands, search, categoryFilter, locationFilter, providerFilter, storeFilter, sortBy]);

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
  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    providerFilter !== 'all' ||
    storeFilter !== 'all';

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#FFFEF7] text-[#0F172A] flex flex-col">
      {/* Sunshine Yellow Ambient Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[560px]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF7B3] via-[#FDF296] to-[#FFFEF7]" />
        <div className="absolute -left-32 top-16 h-[320px] w-[320px] rounded-full bg-[#EDD600]/30 blur-[100px]" />
        <div className="absolute -right-32 top-10 h-[320px] w-[320px] rounded-full bg-[#FDE68A]/50 blur-[100px]" />
      </div>

      {/* Floating Glass Navbar */}
      <header className="sticky top-3 z-40 px-3 sm:px-6 lg:px-10">
        <div className={`${glass} mx-auto max-w-7xl rounded-3xl lg:rounded-full px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" aria-label="BizReviews home" className="shrink-0">
              <BizReviewsIcon size={40} />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A]">
                  BizReviews Super-Admin
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE6B0] bg-white/90 px-2.5 py-0.5 text-[11px] font-mono text-[#0F172A]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveStatus === 'reconnecting'
                        ? 'bg-amber-500'
                        : 'bg-[#EDD600] ring-2 ring-[#0F172A]/20 animate-pulse'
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
              <p className="text-xs text-[#475569] truncate">
                <span className="font-mono">{currentAdminEmail}</span> · Monitoring brands, categories, locations &amp; usage
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE6B0] bg-white/90 hover:bg-white hover:border-[#EDD600] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EFE6B0] bg-white/90 hover:bg-white hover:border-[#EDD600] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>My Brand Desk</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <div className="rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#854D0E]">Registered Users</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">{overview.totalUsers}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              +{overview.newUsers7d} (7d) · {overview.googleSignups} Google / {overview.emailSignups} Email
            </p>
          </div>
          <div className="rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#854D0E]">Active Brands (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">{overview.activeBrands30d}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {overview.onboardedUsers} completed onboarding
            </p>
          </div>
          <div className="rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A16207]">Active Stores</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">{overview.totalStores}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {overview.unassignedStoresCount > 0
                ? `${overview.unassignedStoresCount} legacy unassigned`
                : '1 store per brand'}
            </p>
          </div>
          <div className="rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A16207]">Scans (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">{overview.scans30d}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">Customer QR opens</p>
          </div>
          <div className="rounded-3xl border border-[#EFE6B0] bg-gradient-to-br from-white to-[#FFFBE6] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A16207]">AI Drafts (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">{overview.suggestions30d}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {overview.suggestionsThisMonth} this month
            </p>
          </div>
          <div className="rounded-3xl border border-[#EDD600] bg-gradient-to-br from-white to-[#FEF9C3] p-4 sm:p-5 shadow-xs">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#854D0E]">Conversions (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0F172A]">
              {overview.copies30d}{' '}
              <span className="text-sm font-normal text-[#64748B]">/ {overview.whatsapp30d} WA</span>
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">Google copies / WhatsApp</p>
          </div>
        </section>

        {actionNotice && (
          <div className="flex items-center justify-between rounded-2xl bg-[#FEF9C3] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#0F172A]">
            <span>{actionNotice}</span>
            <button type="button" onClick={() => setActionNotice(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actionError && (
          <div className="flex items-center justify-between rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Brand Categories & Locations Cards */}
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#EFE6B0] bg-white/95 backdrop-blur-xl p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDD600] text-[#0F172A]">
                  <Tag className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-bold text-[#0F172A]">Brand Types (Categories)</h2>
              </div>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="text-xs font-semibold text-[#854D0E] hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
            {snapshot.categoryBreakdown.length === 0 ? (
              <p className="text-sm text-[#64748B]">No brand categories yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {snapshot.categoryBreakdown.map((item) => {
                  const selected = categoryFilter.toLowerCase() === item.label.toLowerCase();
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setCategoryFilter((prev) =>
                          prev.toLowerCase() === item.label.toLowerCase() ? 'all' : item.label
                        )
                      }
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        selected
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-[#FFFEF7] border-[#EFE6B0] text-[#0F172A] hover:border-[#EDD600]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                          selected ? 'bg-[#EDD600] text-[#0F172A]' : 'bg-[#FEF9C3] text-[#854D0E]'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#EFE6B0] bg-white/95 backdrop-blur-xl p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDD600] text-[#0F172A]">
                  <MapPin className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-bold text-[#0F172A]">Locations (Cities)</h2>
              </div>
              {locationFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setLocationFilter('all')}
                  className="text-xs font-semibold text-[#854D0E] hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
            {snapshot.locationBreakdown.length === 0 ? (
              <p className="text-sm text-[#64748B]">No brand locations yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {snapshot.locationBreakdown.map((item) => {
                  const selected = locationFilter.toLowerCase() === item.label.toLowerCase();
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setLocationFilter((prev) =>
                          prev.toLowerCase() === item.label.toLowerCase() ? 'all' : item.label
                        )
                      }
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        selected
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-[#FFFEF7] border-[#EFE6B0] text-[#0F172A] hover:border-[#EDD600]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                          selected ? 'bg-[#EDD600] text-[#0F172A]' : 'bg-[#FEF9C3] text-[#854D0E]'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Registered Brand Users Directory */}
        <section className="rounded-3xl border border-[#EFE6B0] bg-white/95 backdrop-blur-xl shadow-[0_18px_50px_-28px_rgba(133,108,0,0.22)] overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#EFE6B0] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#854D0E]" />
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Registered Brands &amp; Usage ({filteredBrands.length} of {snapshot.brands.length})
                </h2>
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
                  className="text-xs font-semibold text-[#854D0E] hover:underline"
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search brand, email, city, slug..."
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
                <option value="scans">Sort: Most Scans</option>
                <option value="suggest">Sort: Most AI Drafts</option>
                <option value="copy">Sort: Most Google Copies</option>
                <option value="whatsapp">Sort: Most WhatsApp</option>
              </select>
            </div>
          </div>

          {filteredBrands.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              No brand accounts match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE6B0] bg-[#FFFDF2] text-[11px] font-mono uppercase tracking-wider text-[#475569]">
                    <th className="py-3.5 px-4">Brand &amp; Owner</th>
                    <th className="py-3.5 px-4">Brand Type &amp; Location</th>
                    <th className="py-3.5 px-4">Store QR Link</th>
                    <th className="py-3.5 px-3 text-right">Scans</th>
                    <th className="py-3.5 px-3 text-right">AI Drafts</th>
                    <th className="py-3.5 px-3 text-right">Google</th>
                    <th className="py-3.5 px-3 text-right">WA</th>
                    <th className="py-3.5 px-3 text-right">Month Quota</th>
                    <th className="py-3.5 px-4">Joined / Active</th>
                    <th className="py-3.5 px-4 text-right">Tools</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6B0] text-xs sm:text-sm">
                  {filteredBrands.map(({ profile, store }) => {
                    const displayBrand = store?.name || profile.brand_name || 'Pending Onboarding';
                    const displayCategory = store?.category || profile.brand_category || 'Not set';
                    const displayCity = store?.city || profile.city || 'Not set';

                    return (
                      <tr key={profile.id} className="hover:bg-[#FFFBE6]/70 transition-colors">
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-bold text-[#0F172A]">{displayBrand}</div>
                          <div className="text-xs text-[#64748B]">
                            {profile.full_name ? `${profile.full_name} · ` : ''}
                            <span className="font-mono">{profile.email}</span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-mono uppercase border ${
                                profile.auth_provider === 'google'
                                  ? 'bg-[#FEF9C3] border-[#EDD600] text-[#854D0E]'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                              }`}
                            >
                              {profile.auth_provider}
                            </span>
                            {profile.role === 'superadmin' && (
                              <span className="rounded-full px-2 py-0.5 text-[10px] font-mono uppercase bg-[#0F172A] text-white">
                                superadmin
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-[#0F172A]">{displayCategory}</div>
                          <div className="text-xs text-[#64748B]">
                            {displayCity}
                            {profile.country ? `, ${profile.country}` : ''}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          {store ? (
                            <Link
                              href={`/r/${store.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 rounded-full bg-[#FEF9C3] border border-[#EDD600] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#0F172A] hover:bg-[#EDD600] transition-colors"
                            >
                              /r/{store.slug}
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          ) : (
                            <span className="text-xs text-[#64748B]">No store yet</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right font-bold tabular-nums align-top">
                          {store?.scans_30d ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold tabular-nums align-top">
                          {store?.suggestions_30d ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold tabular-nums align-top">
                          {store?.copies_30d ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold tabular-nums text-[#854D0E] align-top">
                          {store?.whatsapp_30d ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-xs text-[#64748B] tabular-nums align-top">
                          {store ? `${store.suggestions_this_month} / ${store.monthly_quota}` : '—'}
                        </td>

                        <td className="py-3.5 px-4 align-top text-xs text-[#64748B]">
                          <div>Joined {formatDateShort(profile.created_at)}</div>
                          <div className="text-[11px] font-mono">
                            Seen {formatDateTime(profile.last_seen_at)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top text-right">
                          {store ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openQuotaModal(store)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#EFE6B0] bg-white hover:border-[#EDD600] px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
                                title="Adjust monthly quota"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                                Quota
                              </button>
                              <button
                                type="button"
                                onClick={() => setQrStudioStore(store)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-2.5 py-1 text-xs font-semibold text-white"
                                title="Preview / download QR"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#64748B]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Unassigned Legacy Stores */}
        {snapshot.unassignedStores.length > 0 && (
          <section className="rounded-3xl border border-[#EFE6B0] bg-white/95 backdrop-blur-xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#EFE6B0] bg-[#FFFDF2]">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Unassigned / Legacy Stores ({snapshot.unassignedStores.length})
              </h2>
              <p className="text-xs text-[#64748B]">
                Pre-existing stores remain live at their QR links and can be assigned to any registered brand without a store.
              </p>
            </div>
            <div className="divide-y divide-[#EFE6B0]">
              {snapshot.unassignedStores.map((store) => (
                <div
                  key={store.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-[#0F172A]">{store.name}</span>
                      <Link
                        href={`/r/${store.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#854D0E] hover:underline"
                      >
                        /r/{store.slug}
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="text-xs text-[#64748B]">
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
                      className="inline-flex items-center gap-1 rounded-full border border-[#EFE6B0] bg-white hover:border-[#EDD600] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A]"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Quota ({store.monthly_quota})
                    </button>

                    <button
                      type="button"
                      onClick={() => setQrStudioStore(store)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-3.5 py-1.5 text-xs font-semibold text-white"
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
            <h2 className="text-sm font-bold text-[#0F172A]">Recent Platform Activity</h2>
            <span className="text-xs font-mono text-[#64748B]">Latest {snapshot.recentEvents.length}</span>
          </div>
          {snapshot.recentEvents.length === 0 ? (
            <div className="rounded-3xl border border-[#EFE6B0] bg-white px-6 py-7 text-sm text-[#64748B]">
              No customer events recorded across the platform yet.
            </div>
          ) : (
            <div className="rounded-3xl border border-[#EFE6B0] bg-white divide-y divide-[#EFE6B0] overflow-hidden">
              {snapshot.recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm hover:bg-[#FFFBE6]/65 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        ev.type === 'whatsapp'
                          ? 'bg-[#EDD600] border-[#D4BE00] text-[#0F172A]'
                          : ev.type === 'copy'
                            ? 'bg-[#0F172A] border-[#0F172A] text-white'
                            : ev.type === 'suggest'
                              ? 'bg-[#FEF9C3] border-[#EDD600] text-[#854D0E]'
                              : 'bg-[#FFFEF7] border-[#EFE6B0] text-[#475569]'
                      }`}
                    >
                      {EVENT_LABELS[ev.type]}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{ev.store_name}</span>
                    {ev.store_slug && (
                      <span className="text-xs font-mono text-[#64748B]">/r/{ev.store_slug}</span>
                    )}
                    {ev.rating !== null && (
                      <span className="text-xs font-mono bg-[#FEF9C3] border border-[#EDD600] rounded-full px-2 py-0.5 text-[#0F172A]">
                        {ev.rating}/5★
                      </span>
                    )}
                  </div>
                  <time dateTime={ev.created_at} suppressHydrationWarning className="text-xs font-mono text-[#64748B]">
                    {formatDateTime(ev.created_at)}
                  </time>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Edit Monthly Quota Modal */}
      {quotaModalStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border border-[#EFE6B0] shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0F172A]">
                Monthly Quota · {quotaModalStore.name}
              </h2>
              <button
                type="button"
                onClick={() => setQuotaModalStore(null)}
                className="rounded-full p-1 text-[#64748B] hover:bg-[#FEF9C3] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuota} className="space-y-4">
              <div>
                <label htmlFor="quota-limit" className="block text-xs font-semibold text-[#0F172A] mb-1">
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
                  className="w-full rounded-2xl border border-[#EFE6B0] bg-[#FFFEF7] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:border-[#D4BE00]"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuotaModalStore(null)}
                  className="rounded-full border border-[#EFE6B0] px-4 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAction}
                  className="rounded-full bg-[#0F172A] hover:bg-[#1E293B] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {isSavingAction ? 'Saving...' : 'Update Quota'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
