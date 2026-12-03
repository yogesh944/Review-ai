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
  Trash2,
  X,
} from 'lucide-react';
import QrStudioModal from '@/components/QrStudioModal';
import { slugify } from '@/lib/slug';
import type { ActivityEvent, EventType, StoreWithStats } from '@/lib/types';

interface StoreFormState {
  name: string;
  slug: string;
  category: string;
  city: string;
  google_place_id: string;
  logo_url: string;
  accent_color: string;
  keywords: string;
  monthly_quota: string;
}

const EMPTY_FORM: StoreFormState = {
  name: '',
  slug: '',
  category: '',
  city: '',
  google_place_id: '',
  logo_url: '',
  accent_color: '#4a6fdc',
  keywords: '',
  monthly_quota: '500',
};

function storeToForm(store: StoreWithStats): StoreFormState {
  return {
    name: store.name,
    slug: store.slug,
    category: store.category,
    city: store.city ?? '',
    google_place_id: store.google_place_id,
    logo_url: store.logo_url ?? '',
    accent_color: store.accent_color || '#4a6fdc',
    keywords: Array.isArray(store.keywords) ? store.keywords.join(', ') : '',
    monthly_quota: String(store.monthly_quota ?? 500),
  };
}

const EVENT_LABELS: Record<EventType, string> = {
  scan: 'QR Scan',
  suggest: 'Draft Generated',
  copy: 'Copy & Open Google',
};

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
}: {
  initialStores: StoreWithStats[];
  initialEvents?: ActivityEvent[];
}) {
  const router = useRouter();
  const [stores, setStores] = useState<StoreWithStats[]>(initialStores);
  const [events, setEvents] = useState<ActivityEvent[]>(initialEvents);
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'realtime' | 'sync' | 'reconnecting'>('connecting');
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingStore, setEditingStore] = useState<StoreWithStats | null>(null);
  const [form, setForm] = useState<StoreFormState>(EMPTY_FORM);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingStore, setDeletingStore] = useState<StoreWithStats | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [qrStudioStore, setQrStudioStore] = useState<StoreWithStats | null>(null);

  const totalScans = stores.reduce((sum, s) => sum + s.scans_30d, 0);
  const totalSuggestions = stores.reduce((sum, s) => sum + s.suggestions_30d, 0);
  const totalCopies = stores.reduce((sum, s) => sum + s.copies_30d, 0);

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
            router.push('/admin/login');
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
      router.push('/admin/login');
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
    setModalMode('add');
    setEditingStore(null);
    setForm(EMPTY_FORM);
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
      logo_url: form.logo_url,
      accent_color: form.accent_color,
      keywords: form.keywords,
      monthly_quota: Number(form.monthly_quota) || 500,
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

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Could not save store.');
        return;
      }

      await reloadStores();
      closeModal();
      setActionMessage(modalMode === 'edit' ? 'Store updated.' : 'Store added.');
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
      if (res.ok) {
        await reloadStores();
        setActionMessage(`Deleted "${deletingStore.name}".`);
        setDeletingStore(null);
        router.refresh();
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#FAFAFA] text-[#1F2937]">
      {/* Full-width Header */}
      <header className="w-full border-b border-[#ECEEF2] bg-[#FFFFFF] px-5 sm:px-8 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="w-4 h-4 rounded-sm bg-[#4A6FDC] inline-block shrink-0"
            aria-label="ReviewHelper home"
          />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold tracking-tight text-[#1F2937]">
                ReviewHelper Admin
              </h1>
              <span
                className="inline-flex items-center gap-1.5 rounded border border-[#ECEEF2] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-mono text-[#1F2937]"
                title="Connected to Supabase Realtime"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    liveStatus === 'reconnecting'
                      ? 'bg-[#FBBF24]'
                      : 'bg-[#2F855A] animate-pulse'
                  }`}
                />
                {liveStatus === 'realtime'
                  ? 'Live · Supabase'
                  : liveStatus === 'sync'
                    ? 'Auto-sync · Supabase'
                    : liveStatus === 'reconnecting'
                      ? 'Reconnecting'
                      : 'Connecting'}
              </span>
            </div>
            <p className="text-xs text-[#6B7280]">
              {stores.length} {stores.length === 1 ? 'store' : 'stores'} · 30-day overview
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add store</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-3.5 py-2 text-sm font-medium text-[#1F2937] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </header>

      {/* Full-width Summary Strip */}
      <section className="w-full border-b border-[#ECEEF2] grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#ECEEF2]">
        <div className="bg-[#EEF2FF] px-5 sm:px-8 lg:px-12 py-4">
          <p className="text-xs font-mono uppercase tracking-wider text-[#4A6FDC]">Stores</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1F2937]">{stores.length}</p>
        </div>
        <div className="bg-[#EEF2FF] px-5 sm:px-8 lg:px-12 py-4">
          <p className="text-xs font-mono uppercase tracking-wider text-[#4A6FDC]">Scans (30d)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1F2937]">{totalScans}</p>
        </div>
        <div className="bg-[#EEF2FF] px-5 sm:px-8 lg:px-12 py-4">
          <p className="text-xs font-mono uppercase tracking-wider text-[#4A6FDC]">Drafts (30d)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1F2937]">{totalSuggestions}</p>
        </div>
        <div className="bg-[#EEF2FF] px-5 sm:px-8 lg:px-12 py-4">
          <p className="text-xs font-mono uppercase tracking-wider text-[#4A6FDC]">Copies (30d)</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1F2937]">{totalCopies}</p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 w-full px-5 sm:px-8 lg:px-12 py-6 sm:py-8">
        {actionMessage && (
          <div className="mb-5 flex items-center justify-between rounded-lg bg-[#2F855A]/10 border border-[#2F855A]/30 px-4 py-2.5 text-sm text-[#2F855A]">
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-[#2F855A] hover:opacity-70"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {stores.length === 0 ? (
          <div className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] p-10 sm:p-14 text-center">
            <h2 className="text-lg font-semibold text-[#1F2937]">No stores yet</h2>
            <p className="mt-1.5 text-sm text-[#6B7280] max-w-md mx-auto">
              Add your first store to generate a customer review link and downloadable QR poster.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Add store</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile stacked layout */}
            <div className="md:hidden border border-[#ECEEF2] rounded-lg divide-y divide-[#ECEEF2] bg-[#FFFFFF]">
              {stores.map((store) => (
                <div key={store.id} className="p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1F2937] truncate">{store.name}</div>
                      <div className="text-xs text-[#6B7280]">
                        {store.category}
                        {store.city ? ` · ${store.city}` : ''}
                      </div>
                    </div>
                    <Link
                      href={`/r/${store.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#4A6FDC] bg-[#EEF2FF] border border-[#4A6FDC]/20 rounded px-2 py-1 shrink-0"
                    >
                      /r/{store.slug}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-lg bg-[#FAFAFA] border border-[#ECEEF2] p-2.5 text-center">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B7280]">Scans</div>
                      <div className="text-sm font-semibold tabular-nums text-[#1F2937]">
                        {store.scans_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B7280]">Drafts</div>
                      <div className="text-sm font-semibold tabular-nums text-[#1F2937]">
                        {store.suggestions_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B7280]">Copies</div>
                      <div className="text-sm font-semibold tabular-nums text-[#1F2937]">
                        {store.copies_30d}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-[#6B7280]">Quota</div>
                      <div className="text-xs font-semibold tabular-nums text-[#6B7280] mt-0.5">
                        {store.suggestions_this_month}/{store.monthly_quota}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setQrStudioStore(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#4A6FDC] px-2.5 py-2 text-xs font-semibold text-white"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      QR
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#1F2937]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingStore(store)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop full-width table */}
            <div className="hidden md:block rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#ECEEF2] bg-[#FAFAFA] text-xs font-mono uppercase tracking-wider text-[#6B7280]">
                      <th className="py-3.5 px-5">Store</th>
                      <th className="py-3.5 px-4">Customer Link</th>
                      <th className="py-3.5 px-4 text-right">Scans (30d)</th>
                      <th className="py-3.5 px-4 text-right">Drafts (30d)</th>
                      <th className="py-3.5 px-4 text-right">Copies (30d)</th>
                      <th className="py-3.5 px-4 text-right">Month Quota</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEF2] text-sm">
                    {stores.map((store) => (
                      <tr key={store.id} className="hover:bg-[#EEF2FF]/45 transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <span
                              className="w-2.5 h-7 rounded-sm border border-[#ECEEF2] shrink-0"
                              style={{ backgroundColor: store.accent_color || '#4a6fdc' }}
                              title={`Poster accent ${store.accent_color}`}
                            />
                            <div>
                              <div className="font-semibold text-[#1F2937]">{store.name}</div>
                              <div className="text-xs text-[#6B7280]">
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
                            className="inline-flex items-center gap-1 font-mono text-xs text-[#4A6FDC] hover:underline underline-offset-4"
                          >
                            /r/{store.slug}
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                        <td className="py-4 px-4 text-right font-semibold tabular-nums text-[#1F2937]">
                          {store.scans_30d}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold tabular-nums text-[#1F2937]">
                          {store.suggestions_30d}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold tabular-nums text-[#1F2937]">
                          {store.copies_30d}
                        </td>
                        <td className="py-4 px-4 text-right text-xs tabular-nums text-[#6B7280]">
                          {store.suggestions_this_month} / {store.monthly_quota}
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setQrStudioStore(store)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              QR Studio
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(store)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-2.5 py-1.5 text-xs font-semibold text-[#1F2937] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingStore(store)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-[#FFFFFF] hover:bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition-colors"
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
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#1F2937]">Live Activity</h2>
              <p className="text-xs text-[#6B7280]">
                Latest scans, generated drafts, and Google review copies stored in Supabase.
              </p>
            </div>
            <span className="text-xs font-mono text-[#6B7280]">
              Showing {events.length} recent
            </span>
          </div>

          {events.length === 0 ? (
            <div className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] px-5 py-6 text-sm text-[#6B7280]">
              No customer events recorded yet. Open a store&apos;s <code className="font-mono text-xs">/r/&lt;slug&gt;</code> page to see live events appear here.
            </div>
          ) : (
            <div className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] divide-y divide-[#ECEEF2]">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm hover:bg-[#EEF2FF]/35 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold border ${
                        ev.type === 'copy'
                          ? 'bg-[#2F855A]/10 border-[#2F855A]/30 text-[#2F855A]'
                          : ev.type === 'suggest'
                            ? 'bg-[#EEF2FF] border-[#4A6FDC]/25 text-[#4A6FDC]'
                            : 'bg-[#FAFAFA] border-[#ECEEF2] text-[#6B7280]'
                      }`}
                    >
                      {EVENT_LABELS[ev.type]}
                    </span>
                    <span className="font-medium text-[#1F2937] truncate">{ev.store_name}</span>
                    {ev.store_slug && (
                      <span className="text-xs font-mono text-[#6B7280]">/r/{ev.store_slug}</span>
                    )}
                    {ev.rating !== null && (
                      <span className="text-xs font-mono bg-[#FBBF24]/15 border border-[#FBBF24]/40 rounded px-1.5 py-0.5 text-[#1F2937]">
                        {ev.rating}/5★
                      </span>
                    )}
                  </div>
                  <time
                    dateTime={ev.created_at}
                    suppressHydrationWarning
                    className="text-xs font-mono text-[#6B7280] tabular-nums"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/45 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="store-modal-title"
        >
          <div className="w-full max-w-lg rounded-lg bg-[#FFFFFF] border border-[#ECEEF2] p-6 sm:p-7 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#ECEEF2] mb-5">
              <h2 id="store-modal-title" className="text-lg font-semibold text-[#1F2937]">
                {modalMode === 'edit' ? 'Edit store' : 'Add store'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EEF2FF] hover:text-[#1F2937]"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitStore} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Roast & Bean Cafe"
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    placeholder="roast-and-bean-cafe"
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm font-mono text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="Cafe, Salon, Dental Clinic..."
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="Bengaluru"
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Google Place ID or Review URL *
                </label>
                <input
                  type="text"
                  required
                  value={form.google_place_id}
                  onChange={(e) => setForm((p) => ({ ...p, google_place_id: e.target.value }))}
                  placeholder="ChIJN1t_tDeuEmsRUsoyG83frY4 or https://g.page/r/.../review"
                  className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm font-mono text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                />
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  Paste a Google Place ID (ChIJ...) or a direct Google review link (g.page/r/.../review or google.com/search?...#lrd=...).
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Logo URL
                  </label>
                  <input
                    type="url"
                    value={form.logo_url}
                    onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
                    placeholder="https://example.com/logo.png"
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    QR Poster Accent
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      className="h-9 w-12 rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] p-0.5 cursor-pointer"
                      aria-label="Accent color picker"
                    />
                    <input
                      type="text"
                      value={form.accent_color}
                      onChange={(e) => setForm((p) => ({ ...p, accent_color: e.target.value }))}
                      placeholder="#4a6fdc"
                      className="flex-1 rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm font-mono text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Keywords (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.keywords}
                    onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))}
                    placeholder="specialty coffee, breakfast, Indiranagar"
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">
                    Monthly Quota
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={form.monthly_quota}
                    onChange={(e) => setForm((p) => ({ ...p, monthly_quota: e.target.value }))}
                    className="w-full rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] px-3 py-2 text-sm text-[#1F2937] focus:bg-[#FFFFFF] focus:outline-none focus:border-[#4A6FDC] focus:ring-2 focus:ring-[#EEF2FF]"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-4 py-2 text-sm font-semibold text-[#1F2937]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#4A6FDC] hover:bg-[#3B5EC9] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg bg-[#FFFFFF] border border-[#ECEEF2] p-6">
            <h2 className="text-lg font-semibold text-[#1F2937]">Delete store?</h2>
            <p className="mt-2 text-sm text-[#6B7280]">
              This permanently removes <strong>{deletingStore.name}</strong> and its event history. Existing printed QR codes will stop working.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingStore(null)}
                className="rounded-lg border border-[#ECEEF2] bg-[#FFFFFF] hover:border-[#4A6FDC] px-4 py-2 text-sm font-semibold text-[#1F2937]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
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
