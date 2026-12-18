'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  CreditCard,
  ExternalLink,
  Lock,
  LogOut,
  Menu,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import QrStudioModal from '@/components/QrStudioModal';
import { BizReviewsIcon } from '@/components/BizReviewsLogo';
import { GoogleIcon, WhatsAppIcon } from '@/components/BrandIcons';
import { Avatar, EventRow, LiveBadge, Metric, OutcomeSplit, Panel, UsageMeter, cx, ui } from '@/components/DashboardUi';
import { ENTITLEMENTS_BY_MEMBERSHIP, getBillingPlan } from '@/lib/billing';
import { slugify } from '@/lib/slug';
import type {
  ActivityEvent,
  BrandProfile,
  EffectivePlanState,
  EventType,
  MembershipEntitlements,
  StoreWithStats,
} from '@/lib/types';

interface StoreFormState {
  name: string;
  slug: string;
  category: string;
  city: string;
  google_place_id: string;
  whatsapp_number: string;
  logo_url: string;
  accent_color: string;
  keywords: string;
}

function buildInitialAddForm(profile: BrandProfile): StoreFormState {
  const name = profile.brand_name?.trim() || '';
  return {
    name,
    slug: name ? slugify(name) : '',
    category: profile.brand_category?.trim() || '',
    city: profile.city?.trim() || '',
    google_place_id: '',
    whatsapp_number: '',
    logo_url: '',
    accent_color: '#1A73E8',
    keywords: '',
  };
}

function storeToForm(store: StoreWithStats): StoreFormState {
  return {
    name: store.name,
    slug: store.slug,
    category: store.category,
    city: store.city ?? '',
    google_place_id: store.google_place_id,
    whatsapp_number: store.whatsapp_number ?? '',
    logo_url: store.logo_url ?? '',
    accent_color: store.accent_color || '#1A73E8',
    keywords: Array.isArray(store.keywords) ? store.keywords.join(', ') : '',
  };
}

const EVENT_LABELS: Record<EventType, string> = {
  scan: 'QR Scan',
  suggest: 'Draft Generated',
  copy: 'Google Copy',
  whatsapp: 'WhatsApp Feedback',
};

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDashboardClient({
  initialStores,
  initialEvents = [],
  profile,
  isSuperAdmin,
  planState,
  entitlements = ENTITLEMENTS_BY_MEMBERSHIP.gold,
}: {
  initialStores: StoreWithStats[];
  initialEvents?: ActivityEvent[];
  profile: BrandProfile;
  isSuperAdmin: boolean;
  planState?: EffectivePlanState;
  entitlements?: MembershipEntitlements;
}) {
  const router = useRouter();
  const [stores, setStores] = useState<StoreWithStats[]>(initialStores);
  const [events, setEvents] = useState<ActivityEvent[]>(initialEvents);
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'realtime' | 'sync' | 'reconnecting'>('connecting');
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingStore, setEditingStore] = useState<StoreWithStats | null>(null);
  const [form, setForm] = useState<StoreFormState>(() => buildInitialAddForm(profile));
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingStore, setDeletingStore] = useState<StoreWithStats | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [qrStudioStore, setQrStudioStore] = useState<StoreWithStats | null>(null);
  const [isSuggestingKeywords, setIsSuggestingKeywords] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const canCreateStore = stores.length < entitlements.maxStores;
  const totalScans = stores.reduce((sum, s) => sum + s.scans_30d, 0);
  const totalSuggestions = stores.reduce((sum, s) => sum + s.suggestions_30d, 0);
  const totalCopies = stores.reduce((sum, s) => sum + s.copies_30d, 0);
  const totalWhatsapp = stores.reduce((sum, s) => sum + (s.whatsapp_30d ?? 0), 0);

  useEffect(() => {
    const source = new EventSource('/api/admin/realtime');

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
        const data = JSON.parse((event as MessageEvent).data) as {
          stores?: StoreWithStats[];
          events?: ActivityEvent[];
        };
        if (Array.isArray(data.stores)) {
          setStores(data.stores);
        }
        if (Array.isArray(data.events)) {
          setEvents(data.events);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });

    source.onerror = () => {
      setLiveStatus('reconnecting');
      void fetch('/api/admin/stores', { cache: 'no-store' })
        .then((res) => {
          if (res.status === 401) {
            source.close();
            router.push('/login');
          } else if (res.status === 402) {
            source.close();
            router.push('/billing');
          }
        })
        .catch(() => { });
    };

    return () => {
      source.close();
    };
  }, [router]);

  async function reloadStores() {
    const res = await fetch('/api/admin/stores?includeEvents=1', { cache: 'no-store' });
    if (res.status === 401) {
      router.push('/login');
      return;
    }
    if (res.status === 402) {
      router.push('/billing');
      return;
    }
    const data = (await res.json().catch(() => ({}))) as {
      stores?: StoreWithStats[];
      events?: ActivityEvent[];
    };
    if (res.ok && data.stores) {
      setStores(data.stores);
      if (Array.isArray(data.events)) {
        setEvents(data.events);
      }
    }
  }

  function openAddModal() {
    if (!canCreateStore) return;
    setModalMode('add');
    setEditingStore(null);
    setForm(buildInitialAddForm(profile));
    setSlugManuallyEdited(false);
    setFormError(null);
  }

  function openEditModal(store: StoreWithStats) {
    setModalMode('edit');
    setEditingStore(store);
    setForm(storeToForm(store));
    setSlugManuallyEdited(true);
    setFormError(null);
  }

  function closeModal() {
    setModalMode(null);
    setEditingStore(null);
    setFormError(null);
  }

  function handleNameChange(value: string) {
    setForm((prev) => ({
      ...prev,
      name: value,
      slug: !slugManuallyEdited ? slugify(value) : prev.slug,
    }));
  }

  function handleSlugChange(value: string) {
    setSlugManuallyEdited(true);
    setForm((prev) => ({
      ...prev,
      slug: value,
    }));
  }

  async function handleSuggestKeywords() {
    if (!form.name.trim() || !form.category.trim()) {
      setFormError('Enter store Name and Category first so AI can recommend 5 keywords.');
      return;
    }
    setFormError(null);
    setIsSuggestingKeywords(true);
    try {
      const res = await fetch('/api/admin/keywords', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          city: form.city,
        }),
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (res.status === 402) {
        router.push('/billing');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        keywords?: string[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.keywords)) {
        setFormError(data.error || 'Could not suggest keywords right now.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        keywords: data.keywords!.slice(0, 5).join(', '),
      }));
    } catch {
      setFormError('Network error while suggesting keywords.');
    } finally {
      setIsSuggestingKeywords(false);
    }
  }

  async function handleSubmitStore(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);

    const payload = {
      name: form.name,
      slug: form.slug,
      category: form.category,
      city: form.city,
      google_place_id: form.google_place_id,
      whatsapp_number: entitlements.whatsappCareEnabled
        ? form.whatsapp_number
        : editingStore?.whatsapp_number ?? '',
      logo_url: entitlements.customQrBrandingEnabled
        ? form.logo_url
        : editingStore?.logo_url ?? '',
      accent_color: entitlements.customQrBrandingEnabled
        ? form.accent_color
        : editingStore?.accent_color ?? '#EDD600',
      keywords: form.keywords,
    };

    try {
      const url =
        modalMode === 'edit' && editingStore
          ? `/api/admin/stores/${editingStore.id}`
          : '/api/admin/stores';
      const method = modalMode === 'edit' ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (res.status === 402) {
        router.push('/billing');
        return;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Could not save store.');
        return;
      }

      await reloadStores();
      closeModal();
      setActionMessage(modalMode === 'edit' ? 'Store updated.' : 'Store created.');
      router.refresh();
    } catch {
      setFormError('Network error while saving store.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingStore) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/stores/${deletingStore.id}`, {
        method: 'DELETE',
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (res.status === 402) {
        router.push('/billing');
        return;
      }
      if (res.ok) {
        await reloadStores();
        setActionMessage(`Deleted "${deletingStore.name}". You can create a new store anytime.`);
        setDeletingStore(null);
        router.refresh();
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const totalQuotaUsed = stores.reduce((sum, s) => sum + s.suggestions_this_month, 0);
  const totalQuotaLimit = stores.reduce((sum, s) => sum + s.monthly_quota, 0);
  const rate = (n: number) => (totalScans > 0 ? `${Math.round((n / totalScans) * 100)}% of scans` : 'No scans yet');
  const firstName = profile.full_name?.trim().split(/\s+/)[0];
  const planName = planState
    ? getBillingPlan(planState.planTier)?.name ?? (planState.isComped ? 'Complimentary' : 'Plan')
    : null;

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
              <h1 className="truncate text-[15px] font-bold leading-tight">{profile.brand_name || 'BizReviews Desk'}</h1>
              <p className="truncate text-xs text-[#5F6368]">{profile.email}</p>
            </div>
            <LiveBadge status={liveStatus} className="hidden sm:inline-flex" />
          </div>

          <div className="hidden items-center gap-2 md:flex">
            {isSuperAdmin && (
              <Link href="/super-admin" className={cx(ui.btn, ui.btnSoftBlue)}>
                <ShieldCheck className="h-4 w-4" />
                Super Admin
              </Link>
            )}
            {canCreateStore && stores.length > 0 && (
              <button type="button" onClick={openAddModal} className={cx(ui.btn, ui.btnPrimary)}>
                <Plus className="h-4 w-4" />
                Create store
              </button>
            )}
            <button type="button" onClick={handleLogout} className={cx(ui.btn, ui.btnGhost)}>
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
            className={cx(ui.btn, ui.btnGhost, 'h-10 w-10 shrink-0 p-0 md:hidden')}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-2 border-t border-[#DADCE0] bg-white px-4 py-4 shadow-lg md:hidden">
            <LiveBadge status={liveStatus} className="mb-1 sm:hidden" />
            {isSuperAdmin && (
              <Link href="/super-admin" onClick={() => setMobileMenuOpen(false)} className={cx(ui.btn, ui.btnSoftBlue, 'w-full py-2.5')}>
                <ShieldCheck className="h-4 w-4" />
                Super Admin
              </Link>
            )}
            {!isSuperAdmin && planState && (
              <Link href="/billing" onClick={() => setMobileMenuOpen(false)} className={cx(ui.btn, ui.btnGhost, 'w-full py-2.5')}>
                <CreditCard className="h-4 w-4 text-[#5F6368]" />
                {planName}
                {planState.daysRemaining !== null ? ` · ${planState.daysRemaining}d left` : ''}
              </Link>
            )}
            {canCreateStore && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAddModal();
                }}
                className={cx(ui.btn, ui.btnPrimary, 'w-full py-2.5')}
              >
                <Plus className="h-4 w-4" />
                Create store
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void handleLogout();
              }}
              className={cx(ui.btn, ui.btnGhost, 'w-full py-2.5')}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className={cx(ui.container, 'flex-1 space-y-6 py-8')}>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{firstName ? `Hi, ${firstName}` : 'Your overview'}</h2>
          <p className="mt-1 text-sm text-[#5F6368]">
            How your QR is performing, last 30 days
            {profile.brand_category ? ` · ${profile.brand_category}` : ''}
            {profile.city ? ` · ${profile.city}` : ''}
          </p>
        </div>

        {actionMessage && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CEEAD6] bg-[#E6F4EA] px-4 py-3 text-sm font-medium text-[#137333]">
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4" />
              {actionMessage}
            </span>
            <button type="button" onClick={() => setActionMessage(null)} className="hover:opacity-70" aria-label="Dismiss message">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {stores.length === 0 ? (
          /* Onboarding */
          <section className={cx(ui.card, 'p-8 sm:p-12')}>
            <div className="mx-auto max-w-2xl text-center">
              <div className="mx-auto flex w-fit -space-x-2">
                <GoogleIcon className="h-11 w-11 rounded-full border border-[#DADCE0] bg-white p-2 ring-4 ring-white" />
                <WhatsAppIcon className="h-11 w-11 rounded-full ring-4 ring-white" />
              </div>
              <h2 className="mt-5 text-xl font-bold">Set up your store QR desk</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#5F6368]">
                One link and one QR standee. Happy customers post on Google, unhappy ones message you on WhatsApp.
              </p>
              <ol className="mt-8 grid gap-3 text-left sm:grid-cols-3">
                {[
                  ['1', 'Create your store', 'Name, Google link and WhatsApp number.'],
                  ['2', 'Print your QR standee', 'Branded with your logo and colour.'],
                  ['3', 'Watch reviews arrive', 'Usage shows up here live.'],
                ].map(([n, t, d]) => (
                  <li key={n} className="rounded-xl border border-[#E8EAED] bg-[#F8F9FA] p-4">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1A73E8] text-xs font-bold text-white">{n}</span>
                    <p className="mt-3 text-sm font-semibold">{t}</p>
                    <p className="mt-1 text-xs text-[#5F6368]">{d}</p>
                  </li>
                ))}
              </ol>
              <button type="button" onClick={openAddModal} className={cx(ui.btn, ui.btnPrimary, 'mt-8 px-6 py-3')}>
                <Plus className="h-4 w-4" />
                Create my store
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Usage */}
            <section className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Metric kind="scan" label="QR scans" value={totalScans} hint="Customers who opened your page" />
                  <Metric kind="suggest" label="AI drafts" value={totalSuggestions} hint={rate(totalSuggestions)} />
                  <Metric kind="copy" label="Google reviews" value={totalCopies} hint={rate(totalCopies)} />
                  <Metric kind="whatsapp" label="WhatsApp" value={totalWhatsapp} hint={rate(totalWhatsapp)} />
                </div>
                <Panel title="Where customers end up" subtitle="Based on the rating they choose after scanning">
                  <OutcomeSplit google={totalCopies} whatsapp={totalWhatsapp} />
                </Panel>
              </div>

              <div className="space-y-4">
                <Panel title="AI drafts this month" subtitle="Resets on the 1st">
                  <p className="text-3xl font-bold tabular-nums tracking-tight">
                    {totalQuotaUsed}
                    <span className="text-base font-medium text-[#5F6368]"> / {totalQuotaLimit.toLocaleString()}</span>
                  </p>
                  <UsageMeter used={totalQuotaUsed} limit={totalQuotaLimit} className="mt-3" />
                  <p className="mt-2 text-xs text-[#5F6368]">
                    {Math.max(0, totalQuotaLimit - totalQuotaUsed).toLocaleString()} drafts remaining
                  </p>
                </Panel>

                {!isSuperAdmin && planState && (
                  <Panel title="Your membership">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">
                          {planName} · {entitlements.membershipName}
                        </p>
                        <p className="text-xs text-[#5F6368]">
                          {planState.daysRemaining !== null ? `${planState.daysRemaining} days left` : 'No expiry'} ·{' '}
                          {entitlements.maxStores} {entitlements.maxStores > 1 ? 'stores' : 'store'} ·{' '}
                          {entitlements.monthlyQuota.toLocaleString()} AI/mo
                        </p>
                      </div>
                      <Link href="/billing" className={cx(ui.btn, ui.btnGhost, 'px-3 py-1.5 text-xs')}>
                        <CreditCard className="h-3.5 w-3.5 text-[#5F6368]" />
                        Upgrade
                      </Link>
                    </div>
                  </Panel>
                )}
              </div>
            </section>

            {/* Stores */}
            <Panel
              title={stores.length > 1 ? 'Your stores' : 'Your store'}
              subtitle={`${stores.length} of ${entitlements.maxStores} store${entitlements.maxStores > 1 ? 's' : ''} used`}
              action={
                !canCreateStore && entitlements.maxStores === 1 ? (
                  <Link
                    href="/billing?plan=platinum_1y"
                    className="inline-flex items-center gap-1 rounded-full border border-[#EDD600] bg-[#FBF4C4] px-3 py-1 text-[11px] font-semibold text-[#1C1B18] hover:bg-[#F5DE4B]"
                  >
                    <Lock className="h-3 w-3" />
                    Add up to 5 stores on Platinum
                  </Link>
                ) : undefined
              }
              flush
            >
              <div className="divide-y divide-[#E8EAED]">
                {stores.map((store) => (
                  <div key={store.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar initials={store.name.slice(0, 2).toUpperCase()} tint={store.accent_color || undefined} size="lg" />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{store.name}</p>
                        <p className="truncate text-xs text-[#5F6368]">
                          {store.category}
                          {store.city ? ` · ${store.city}` : ''}
                        </p>
                        <Link
                          href={`/r/${store.slug}`}
                          target="_blank"
                          className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-xs font-semibold text-[#1A73E8] hover:bg-[#D2E3FC]"
                        >
                          /r/{store.slug}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>

                    {stores.length > 1 && (
                      <div className="flex items-center gap-5 text-xs text-[#5F6368]">
                        <span><strong className="text-sm text-[#202124]">{store.scans_30d}</strong> scans</span>
                        <span><strong className="text-sm text-[#202124]">{store.copies_30d}</strong> Google</span>
                        <span><strong className="text-sm text-[#188038]">{store.whatsapp_30d ?? 0}</strong> WhatsApp</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setQrStudioStore(store)} className={cx(ui.btn, ui.btnPrimary)}>
                        <QrCode className="h-4 w-4" />
                        QR Studio
                      </button>
                      <button type="button" onClick={() => openEditModal(store)} className={cx(ui.btn, ui.btnGhost)}>
                        <Pencil className="h-4 w-4" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingStore(store)}
                        className={cx(ui.btn, ui.btnDanger, 'px-2.5')}
                        aria-label={`Delete ${store.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </>
        )}

        {/* Live activity */}
        <Panel
          title="Live activity"
          subtitle="Scans, drafts, Google copies and WhatsApp feedback as they happen"
          action={<span className="text-xs text-[#5F6368]">{events.length} recent</span>}
          flush
        >
          {events.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[#5F6368]">
              Nothing yet. Open your store&apos;s <code className="rounded bg-[#F1F3F4] px-1.5 py-0.5 text-xs text-[#202124]">/r/&lt;slug&gt;</code> link or print your QR standee and activity will appear here.
            </p>
          ) : (
            <div className="divide-y divide-[#E8EAED]">
              {events.map((ev) => (
                <EventRow
                  key={ev.id}
                  type={ev.type}
                  label={EVENT_LABELS[ev.type]}
                  title={ev.store_name}
                  slug={ev.store_slug}
                  rating={ev.rating}
                  time={formatEventTime(ev.created_at)}
                  isoTime={ev.created_at}
                />
              ))}
            </div>
          )}
        </Panel>
      </main>

      {/* Add / Edit store */}
      {modalMode && (
        <div className={cx(ui.overlay, 'overflow-y-auto')} role="dialog" aria-modal="true" aria-labelledby="store-modal-title">
          <div className={cx(ui.modal, 'my-8 max-w-xl p-6 sm:p-7')}>
            <div className="mb-5 flex items-center justify-between border-b border-[#E8EAED] pb-4">
              <div>
                <h2 id="store-modal-title" className="text-lg font-bold">
                  {modalMode === 'edit' ? 'Edit store' : 'Create your store'}
                </h2>
                <p className="text-xs text-[#5F6368]">These details power your QR page and review drafts.</p>
              </div>
              <button type="button" onClick={closeModal} className="rounded-lg p-1.5 text-[#5F6368] hover:bg-[#F1F3F4]" aria-label="Close dialog">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitStore} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ui.label}>Store name *</label>
                  <input type="text" required value={form.name} onChange={(e) => handleNameChange(e.target.value)} placeholder="Roast & Bean Cafe" className={ui.input} />
                </div>
                <div>
                  <label className={ui.label}>Review link *</label>
                  <div className="flex items-center rounded-lg border border-[#DADCE0] bg-white focus-within:border-[#1A73E8] focus-within:ring-2 focus-within:ring-[#1A73E8]/20">
                    <span className="pl-3 text-sm text-[#80868B]">/r/</span>
                    <input type="text" required value={form.slug} onChange={(e) => handleSlugChange(e.target.value)} placeholder="roast-and-bean-cafe" className="w-full rounded-lg bg-transparent px-1.5 py-2 text-sm focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className={ui.label}>Category *</label>
                  <input type="text" required value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} placeholder="Cafe, Salon, Dental Clinic..." className={ui.input} />
                </div>
                <div>
                  <label className={ui.label}>City</label>
                  <input type="text" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} placeholder="Nagpur" className={ui.input} />
                </div>
              </div>

              <div className="grid gap-4 rounded-xl border border-[#E8EAED] bg-[#F8F9FA] p-4 sm:grid-cols-2">
                <div>
                  <label className={cx(ui.label, 'flex items-center gap-1.5')}>
                    <GoogleIcon className="h-3.5 w-3.5" /> Google Place ID or review URL *
                  </label>
                  <input type="text" required value={form.google_place_id} onChange={(e) => setForm((p) => ({ ...p, google_place_id: e.target.value }))} placeholder="ChIJ... or https://g.page/r/.../review" className={ui.input} />
                  <p className={ui.hint}>Where 4–5★ customers post their review.</p>
                </div>
                <div>
                  <label className={cx(ui.label, 'flex items-center justify-between gap-1.5')}>
                    <span className="inline-flex items-center gap-1.5">
                      <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp number
                    </span>
                    {!entitlements.whatsappCareEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF4C4] border border-[#EDD600] px-2 py-0.5 text-[10px] font-bold text-[#1C1B18]">
                        <Lock className="h-2.5 w-2.5" /> Gold+
                      </span>
                    )}
                  </label>
                  <input
                    type="tel"
                    disabled={!entitlements.whatsappCareEnabled}
                    value={form.whatsapp_number}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp_number: e.target.value }))}
                    placeholder={entitlements.whatsappCareEnabled ? '919876543210' : 'Unlocks on Gold & Platinum'}
                    className={cx(ui.input, !entitlements.whatsappCareEnabled && 'bg-[#F1F3F4] text-[#80868B] cursor-not-allowed')}
                  />
                  <p className={ui.hint}>
                    {entitlements.whatsappCareEnabled
                      ? 'For 1–3★ feedback. Country code, no +.'
                      : 'Private 1–3★ WhatsApp Care unlocks on Gold & Platinum.'}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={cx(ui.label, 'flex items-center justify-between gap-1.5')}>
                    <span>Logo URL</span>
                    {!entitlements.customQrBrandingEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF4C4] border border-[#EDD600] px-2 py-0.5 text-[10px] font-bold text-[#1C1B18]">
                        <Lock className="h-2.5 w-2.5" /> Gold+
                      </span>
                    )}
                  </label>
                  <input
                    type="url"
                    disabled={!entitlements.customQrBrandingEnabled}
                    value={form.logo_url}
                    onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
                    placeholder={entitlements.customQrBrandingEnabled ? 'https://example.com/logo.png' : 'Unlocks on Gold & Platinum'}
                    className={cx(ui.input, !entitlements.customQrBrandingEnabled && 'bg-[#F1F3F4] text-[#80868B] cursor-not-allowed')}
                  />
                </div>
                <div>
                  <label className={cx(ui.label, 'flex items-center justify-between gap-1.5')}>
                    <span>QR poster accent</span>
                    {!entitlements.customQrBrandingEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF4C4] border border-[#EDD600] px-2 py-0.5 text-[10px] font-bold text-[#1C1B18]">
                        <Lock className="h-2.5 w-2.5" /> Gold+
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!entitlements.customQrBrandingEnabled}
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      className="h-9 w-12 cursor-pointer rounded-lg border border-[#DADCE0] bg-white p-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      aria-label="Accent color picker"
                    />
                    <input
                      type="text"
                      disabled={!entitlements.customQrBrandingEnabled}
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      placeholder="#1A73E8"
                      className={cx('flex-1', ui.input, !entitlements.customQrBrandingEnabled && 'bg-[#F1F3F4] text-[#80868B] cursor-not-allowed')}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#3C4043]">Brand keywords (up to 5)</label>
                  <button type="button" disabled={isSuggestingKeywords} onClick={() => void handleSuggestKeywords()} className={cx(ui.btn, ui.btnSoftBlue, 'px-2.5 py-1 text-[11px]')}>
                    <Sparkles className="h-3 w-3" />
                    {isSuggestingKeywords ? 'Suggesting...' : 'Suggest with AI'}
                  </button>
                </div>
                <input type="text" value={form.keywords} onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))} placeholder="specialty coffee, quick service, friendly staff, cozy vibe, Pune" className={ui.input} />
                <p className={ui.hint}>Woven naturally into the review drafts your customers see.</p>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F1F3F4] px-4 py-2.5 text-xs text-[#5F6368]">
                <span>Monthly AI review quota ({entitlements.membershipName})</span>
                <span className="font-bold text-[#202124]">{(editingStore?.monthly_quota ?? entitlements.monthlyQuota).toLocaleString()} drafts / month</span>
              </div>

              {formError && <div className="rounded-xl border border-[#F6C7C3] bg-[#FCE8E6] px-4 py-3 text-sm text-[#C5221F]">{formError}</div>}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" onClick={closeModal} className={cx(ui.btn, ui.btnGhost)}>Cancel</button>
                <button type="submit" disabled={isSaving} className={cx(ui.btn, ui.btnPrimary, 'px-6')}>
                  {isSaving ? 'Saving...' : modalMode === 'edit' ? 'Save changes' : 'Create store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deletingStore && (
        <div className={ui.overlay} role="dialog" aria-modal="true">
          <div className={cx(ui.modal, 'max-w-sm p-6')}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8E6] text-[#C5221F]">
              <Trash2 className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold">Delete store?</h2>
            <p className="mt-2 text-sm text-[#5F6368]">
              This permanently removes <strong className="text-[#202124]">{deletingStore.name}</strong> and its event history. Printed QR codes will stop working.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => setDeletingStore(null)} className={cx(ui.btn, ui.btnGhost)}>Cancel</button>
              <button type="button" disabled={isDeleting} onClick={handleConfirmDelete} className={cx(ui.btn, 'bg-[#D93025] text-white hover:bg-[#C5221F]')}>
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Standee Studio */}
      {qrStudioStore && (
        <QrStudioModal
          store={qrStudioStore}
          customBrandingEnabled={entitlements.customQrBrandingEnabled}
          onClose={() => setQrStudioStore(null)}
        />
      )}
    </div>
  );
}