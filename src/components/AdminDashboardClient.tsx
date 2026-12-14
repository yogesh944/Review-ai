'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ExternalLink,
  LogOut,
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
import { DEFAULT_BRAND_MONTHLY_QUOTA, MAX_STORES_PER_ACCOUNT } from '@/lib/constants';
import { slugify } from '@/lib/slug';
import type { ActivityEvent, BrandProfile, EventType, StoreWithStats } from '@/lib/types';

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
    accent_color: '#edd600',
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
    accent_color: store.accent_color || '#edd600',
    keywords: Array.isArray(store.keywords) ? store.keywords.join(', ') : '',
  };
}

const EVENT_LABELS: Record<EventType, string> = {
  scan: 'QR Scan',
  suggest: 'Draft Generated',
  copy: 'Google Copy',
  whatsapp: 'WhatsApp Feedback',
};

const inputClass =
  'w-full rounded-lg border border-[#DAD6C9] bg-white px-3.5 py-2 text-sm text-[#1C1B18] placeholder:text-[#8A867B] transition-colors focus:bg-white focus:outline-none focus:border-[#1C1B18] focus:ring-2 focus:ring-[#F5DE4B]/60';

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function AdminDashboardClient({
  initialStores,
  initialEvents = [],
  profile,
  isSuperAdmin,
}: {
  initialStores: StoreWithStats[];
  initialEvents?: ActivityEvent[];
  profile: BrandProfile;
  isSuperAdmin: boolean;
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

  const canCreateStore = stores.length < MAX_STORES_PER_ACCOUNT;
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
          }
        })
        .catch(() => {});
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
      whatsapp_number: form.whatsapp_number,
      logo_url: form.logo_url,
      accent_color: form.accent_color,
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
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#1C1B18] truncate">
                  {profile.brand_name || 'BizReviews Desk'}
                </h1>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DA] bg-white px-2.5 py-0.5 text-[11px] font-mono text-[#1C1B18]"
                  title="Connected to Supabase Realtime"
                >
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
                {profile.brand_category ? profile.brand_category : 'Brand workspace'}
                {profile.city ? ` · ${profile.city}` : ''}
                {' · '}
                <span className="font-mono">{profile.email}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <Link
                href="/super-admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EDD600] bg-[#F5DE4B] hover:bg-[#EDD600] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Super Admin</span>
              </Link>
            )}

            {canCreateStore ? (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create Store</span>
              </button>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EDD600] bg-[#FBF4C4] px-3.5 py-2 text-xs font-semibold text-[#1C1B18]"
                title="Each account allows 1 store link and QR studio"
              >
                1 / 1 Store Active
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1C1B18] transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-6 sm:py-8 space-y-6">
        {/* KPI Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#EDD600] bg-[#FBF4C4] p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">Store Slot</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1B18]">
              {stores.length}/{MAX_STORES_PER_ACCOUNT}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">Scans (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1B18]">{totalScans}</p>
          </div>
          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">AI Drafts (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1B18]">{totalSuggestions}</p>
          </div>
          <div className="rounded-2xl border border-[#E7E4DA] bg-white p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">Google Copies (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1B18]">{totalCopies}</p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#E7E4DA] bg-[#F4F2EA] p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#1E8E4E]">WhatsApp (30d)</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1B18]">{totalWhatsapp}</p>
          </div>
        </section>

        {actionMessage && (
          <div className="flex items-center justify-between rounded-xl bg-[#FBF4C4] border border-[#EDD600] px-4 py-3 text-sm font-medium text-[#1C1B18]">
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-[#1C1B18] hover:opacity-70"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {stores.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_18px_40px_-28px_rgba(28,27,24,0.18)] p-10 sm:p-14 text-center">
            <h2 className="text-xl font-bold text-[#1C1B18]">Create your store QR desk</h2>
            <p className="mt-2 text-sm text-[#6B675E] max-w-md mx-auto">
              Each account includes 1 dedicated review link, custom brand-logo QR standee generator, 5-keyword Google review AI drafts, and WhatsApp feedback routing.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-6 py-3 text-sm font-semibold text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create my store</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile stacked layout */}
            <div className="md:hidden rounded-2xl border border-[#E7E4DA] divide-y divide-[#E7E4DA] bg-white">
              {stores.map((store) => (
                <div key={store.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-[#1C1B18] truncate">{store.name}</div>
                      <div className="text-xs text-[#6B675E]">
                        {store.category}
                        {store.city ? ` · ${store.city}` : ''}
                      </div>
                    </div>
                    <Link
                      href={`/r/${store.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#1C1B18] bg-[#FBF4C4] border border-[#EDD600] rounded-full px-3 py-1 shrink-0 font-semibold"
                    >
                      /r/{store.slug}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-[#F4F2EA] border border-[#E7E4DA] p-3 text-center">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B675E]">Scans</div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1B18]">
                        {store.scans_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B675E]">AI</div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1B18]">
                        {store.suggestions_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B675E]">Google</div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1B18]">
                        {store.copies_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#1E8E4E]">WA</div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1B18]">
                        {store.whatsapp_30d ?? 0}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B675E]">Quota</div>
                      <div className="text-xs font-bold tabular-nums text-[#6B675E] mt-0.5">
                        {store.suggestions_this_month}/{store.monthly_quota}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setQrStudioStore(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-2.5 py-2.5 text-xs font-semibold text-white transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      QR
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-2.5 py-2.5 text-xs font-semibold text-[#1C1B18] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingStore(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 px-2.5 py-2.5 text-xs font-semibold text-red-700 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block rounded-2xl border border-[#E7E4DA] bg-white shadow-[0_18px_40px_-28px_rgba(28,27,24,0.14)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E4DA] bg-[#F4F2EA] text-[11px] font-mono uppercase tracking-wider text-[#6B675E]">
                      <th className="py-4 px-5">Store</th>
                      <th className="py-4 px-4">Customer Link</th>
                      <th className="py-4 px-4 text-right">Scans (30d)</th>
                      <th className="py-4 px-4 text-right">AI Drafts</th>
                      <th className="py-4 px-4 text-right">Google (4–5★)</th>
                      <th className="py-4 px-4 text-right">WhatsApp (1–3★)</th>
                      <th className="py-4 px-4 text-right">Month Quota</th>
                      <th className="py-4 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E4DA] text-sm">
                    {stores.map((store) => (
                      <tr key={store.id} className="hover:bg-[#FBFAF6] transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <span
                              className="w-3 h-7 rounded-full border border-[#E7E4DA] shrink-0"
                              style={{ backgroundColor: store.accent_color || '#edd600' }}
                              title={`Poster accent ${store.accent_color}`}
                            />
                            <div>
                              <div className="font-bold text-[#1C1B18]">{store.name}</div>
                              <div className="text-xs text-[#6B675E]">
                                {store.category}
                                {store.city ? ` · ${store.city}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <Link
                            href={`/r/${store.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 rounded-full bg-[#FBF4C4] border border-[#EDD600] px-3 py-1 font-mono text-xs font-semibold text-[#1C1B18] hover:bg-[#F5DE4B] transition-colors"
                          >
                            /r/{store.slug}
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                        <td className="py-4 px-4 text-right font-bold tabular-nums text-[#1C1B18]">
                          {store.scans_30d}
                        </td>
                        <td className="py-4 px-4 text-right font-bold tabular-nums text-[#1C1B18]">
                          {store.suggestions_30d}
                        </td>
                        <td className="py-4 px-4 text-right font-bold tabular-nums text-[#1C1B18]">
                          {store.copies_30d}
                        </td>
                        <td className="py-4 px-4 text-right font-bold tabular-nums text-[#1E8E4E]">
                          {store.whatsapp_30d ?? 0}
                        </td>
                        <td className="py-4 px-4 text-right text-xs font-mono tabular-nums text-[#6B675E]">
                          {store.suggestions_this_month} / {store.monthly_quota}
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setQrStudioStore(store)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              QR Studio
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(store)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-3 py-1.5 text-xs font-semibold text-[#1C1B18] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingStore(store)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Real-time Supabase Event Log */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
            <div>
              <h2 className="text-sm font-bold text-[#1C1B18]">Live Activity</h2>
              <p className="text-xs text-[#6B675E]">
                Scans, AI drafts, Google copies, and WhatsApp feedback for your store.
              </p>
            </div>
            <span className="text-xs font-mono text-[#6B675E]">
              Showing {events.length} recent
            </span>
          </div>

          {events.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E4DA] bg-white px-6 py-7 text-sm text-[#6B675E]">
              No customer events recorded yet. Open your store&apos;s <code className="font-mono text-xs text-[#1C1B18]">/r/&lt;slug&gt;</code> link or print your QR standee to see live activity here.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E7E4DA] bg-white divide-y divide-[#E7E4DA] overflow-hidden">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm hover:bg-[#FBFAF6] transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        ev.type === 'whatsapp'
                          ? 'bg-[#1E8E4E]/10 border-[#1E8E4E]/30 text-[#1E8E4E]'
                          : ev.type === 'copy'
                            ? 'bg-[#1C1B18] border-[#1C1B18] text-white'
                            : ev.type === 'suggest'
                              ? 'bg-[#FBF4C4] border-[#EDD600] text-[#1C1B18]'
                              : 'bg-[#F4F2EA] border-[#E7E4DA] text-[#6B675E]'
                      }`}
                    >
                      {EVENT_LABELS[ev.type]}
                    </span>
                    <span className="font-semibold text-[#1C1B18] truncate">{ev.store_name}</span>
                    {ev.store_slug && (
                      <span className="text-xs font-mono text-[#6B675E]">/r/{ev.store_slug}</span>
                    )}
                    {ev.rating !== null && (
                      <span className="text-xs font-mono bg-[#FBF4C4] border border-[#EDD600] rounded-full px-2 py-0.5 text-[#1C1B18]">
                        {ev.rating}/5★
                      </span>
                    )}
                  </div>
                  <time
                    dateTime={ev.created_at}
                    suppressHydrationWarning
                    className="text-xs font-mono text-[#6B675E] tabular-nums"
                  >
                    {formatEventTime(ev.created_at)}
                  </time>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Add / Edit Store Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="store-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E7E4DA] shadow-[0_24px_60px_-20px_rgba(28,27,24,0.28)] p-6 sm:p-7 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E4DA] mb-5">
              <h2 id="store-modal-title" className="text-lg font-bold text-[#1C1B18]">
                {modalMode === 'edit' ? 'Edit store' : 'Create your store'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-[#6B675E] hover:bg-[#F4F2EA] hover:text-[#1C1B18]"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitStore} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    Store Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Roast & Bean Cafe"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    Review Link Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    placeholder="roast-and-bean-cafe"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="Cafe, Salon, Dental Clinic..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="Nagpur"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    Google Place ID or Review URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.google_place_id}
                    onChange={(e) => setForm((p) => ({ ...p, google_place_id: e.target.value }))}
                    placeholder="ChIJ... or https://g.page/r/.../review"
                    className={`${inputClass} font-mono`}
                  />
                  <p className="mt-1 text-[11px] text-[#6B675E]">
                    Used for 4–5★ Google review links.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    WhatsApp Number (for 1–3★)
                  </label>
                  <input
                    type="tel"
                    value={form.whatsapp_number}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp_number: e.target.value }))}
                    placeholder="919876543210"
                    className={`${inputClass} font-mono`}
                  />
                  <p className="mt-1 text-[11px] text-[#6B675E]">
                    Digits with country code (no +), e.g. 919876543210.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    Logo URL
                  </label>
                  <input
                    type="url"
                    value={form.logo_url}
                    onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
                    placeholder="https://example.com/logo.png"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1B18] mb-1">
                    QR Poster Accent
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      className="h-9 w-12 rounded-lg border border-[#DAD6C9] bg-white p-0.5 cursor-pointer"
                      aria-label="Accent color picker"
                    />
                    <input
                      type="text"
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      placeholder="#edd600"
                      className={`flex-1 ${inputClass} font-mono`}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-[#1C1B18]">
                    Recommended Brand Keywords (5 max shown)
                  </label>
                  <button
                    type="button"
                    disabled={isSuggestingKeywords}
                    onClick={() => void handleSuggestKeywords()}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold bg-[#F5DE4B] text-[#1C1B18] hover:bg-[#EDD600] transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isSuggestingKeywords ? 'Suggesting...' : 'Suggest 5 with AI'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={form.keywords}
                  onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))}
                  placeholder="specialty coffee, quick service, friendly staff, cozy vibe, Pune"
                  className={inputClass}
                />
              </div>

              <div className="rounded-xl border border-[#E7E4DA] bg-[#F4F2EA] px-4 py-2.5 text-xs text-[#6B675E] flex items-center justify-between">
                <span>Monthly AI Review Quota</span>
                <span className="font-mono font-bold text-[#1C1B18]">
                  {(editingStore?.monthly_quota ?? DEFAULT_BRAND_MONTHLY_QUOTA).toLocaleString()} drafts / mo
                </span>
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-sm font-semibold text-[#1C1B18] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#1C1B18] hover:bg-[#35332D] px-6 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {isSaving
                    ? 'Saving...'
                    : modalMode === 'edit'
                      ? 'Save changes'
                      : 'Create store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E7E4DA] shadow-[0_24px_60px_-20px_rgba(28,27,24,0.28)] p-6">
            <h2 className="text-lg font-bold text-[#1C1B18]">Delete store?</h2>
            <p className="mt-2 text-sm text-[#6B675E]">
              This permanently removes <strong className="text-[#1C1B18]">{deletingStore.name}</strong> and its event history. Existing printed QR codes will stop working.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingStore(null)}
                className="rounded-lg border border-[#DAD6C9] bg-white hover:bg-[#F3F1E8] px-4 py-2 text-sm font-semibold text-[#1C1B18] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Standee Studio Modal */}
      {qrStudioStore && (
        <QrStudioModal
          store={qrStudioStore}
          onClose={() => setQrStudioStore(null)}
        />
      )}
    </div>
  );
}
