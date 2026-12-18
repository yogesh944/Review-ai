import { isConfiguredSuperAdminEmail } from './auth-utils';
import {
  ENTITLEMENTS_BY_MEMBERSHIP,
  getEffectivePlanState,
  getMembershipEntitlements,
} from './billing';
import { listPaymentsForUser } from './razorpay';
import { getSupabaseAdmin } from './supabase';
import {
  isNextControlFlowError,
  isSchemaMigrationMissingError,
  isSupabaseConfigError,
} from './supabase-errors';
import type {
  ActivityEvent,
  BrandProfile,
  BrandUsageTotals,
  DailyUsagePoint,
  EventType,
  MembershipEntitlements,
  Store,
  StoreWithStats,
  SuperAdminBrandDetail,
  SuperAdminBrandRow,
  SuperAdminBreakdownItem,
  SuperAdminSnapshot,
} from './types';

export { isNextControlFlowError, isSchemaMigrationMissingError, isSupabaseConfigError };

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load store: ${error.message}`);
  }
  return data as Store | null;
}

export interface StoreAccessResult {
  store: Store;
  qrActive: boolean;
  lockReason: 'unpaid' | 'expired' | 'cancelled' | null;
  entitlements: MembershipEntitlements;
}

/**
 * Loads a store by slug and checks whether its owner still has active billing access.
 * Legacy unassigned stores (owner_id IS NULL) remain active until linked to a brand account.
 */
export async function getStoreWithAccessBySlug(slug: string): Promise<StoreAccessResult | null> {
  const store = await getStoreBySlug(slug);
  if (!store) return null;

  if (!store.owner_id) {
    return {
      store,
      qrActive: true,
      lockReason: null,
      entitlements: ENTITLEMENTS_BY_MEMBERSHIP.gold,
    };
  }

  const supabase = getSupabaseAdmin();
  const { data: ownerData, error: ownerErr } = await supabase
    .from('profiles')
    .select('id, email, role, plan_status, plan_tier, plan_expires_at, paid_at')
    .eq('id', store.owner_id)
    .maybeSingle();

  if (ownerErr) {
    throw new Error(`Failed to verify store subscription status: ${ownerErr.message}`);
  }

  const owner = ownerData as Pick<
    BrandProfile,
    'id' | 'email' | 'role' | 'plan_status' | 'plan_tier' | 'plan_expires_at' | 'paid_at'
  > | null;

  if (!owner) {
    return {
      store,
      qrActive: false,
      lockReason: 'unpaid',
      entitlements: ENTITLEMENTS_BY_MEMBERSHIP.silver,
    };
  }

  const isOwnerSuperAdmin =
    owner.role === 'superadmin' && isConfiguredSuperAdminEmail(owner.email);
  const planState = getEffectivePlanState(owner, isOwnerSuperAdmin);
  const entitlements = getMembershipEntitlements(
    owner.plan_tier,
    isOwnerSuperAdmin,
    owner.plan_status
  );

  if (planState.hasAccess) {
    return { store, qrActive: true, lockReason: null, entitlements };
  }

  return {
    store,
    qrActive: false,
    lockReason:
      planState.isExpired
        ? 'expired'
        : planState.status === 'cancelled'
          ? 'cancelled'
          : 'unpaid',
    entitlements,
  };
}

export async function logEvent(
  storeId: string,
  type: EventType,
  rating?: number | null
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('events').insert({
    store_id: storeId,
    type,
    rating: rating ?? null,
  });

  if (error) {
    throw new Error(`Failed to log ${type} event: ${error.message}`);
  }
}

export function getMonthStartUtcIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString();
}

export async function countMonthlySuggestions(storeId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  const monthStartIso = getMonthStartUtcIso();

  const { count, error } = await supabase
    .from('events')
    .select('*', { count: 'exact', head: true })
    .eq('store_id', storeId)
    .eq('type', 'suggest')
    .gte('created_at', monthStartIso);

  if (error) {
    throw new Error(`Failed to check monthly quota: ${error.message}`);
  }

  return count ?? 0;
}

export async function getRecentSuggestions(storeId: string, limit = 8): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('recent_suggestions')
    .select('text')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load recent suggestions: ${error.message}`);
  }

  return (data ?? []).map((row) => row.text as string).filter(Boolean);
}

export async function saveRecentSuggestion(
  storeId: string,
  text: string,
  keepLatest = 20
): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { error: insertError } = await supabase.from('recent_suggestions').insert({
    store_id: storeId,
    text,
  });

  if (insertError) {
    throw new Error(`Failed to save suggestion: ${insertError.message}`);
  }

  const { data: overflow, error: selectError } = await supabase
    .from('recent_suggestions')
    .select('id')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(keepLatest, keepLatest + 200);

  if (!selectError && overflow && overflow.length > 0) {
    const idsToDelete = overflow.map((row) => row.id);
    await supabase.from('recent_suggestions').delete().in('id', idsToDelete);
  }
}

export async function countStoresForOwner(ownerId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from('stores')
    .select('*', { count: 'exact', head: true })
    .eq('owner_id', ownerId);

  if (error) {
    throw new Error(`Failed to check existing stores: ${error.message}`);
  }

  return count ?? 0;
}

interface StoreStatBucket {
  scans_30d: number;
  suggestions_30d: number;
  copies_30d: number;
  whatsapp_30d: number;
  suggestions_this_month: number;
}

async function computeStoreStatsMap(
  storeList: Store[],
  filterStoreIds?: string[] | null
): Promise<Map<string, StoreStatBucket>> {
  const statsMap = new Map<string, StoreStatBucket>();
  for (const store of storeList) {
    statsMap.set(store.id, {
      scans_30d: 0,
      suggestions_30d: 0,
      copies_30d: 0,
      whatsapp_30d: 0,
      suggestions_this_month: 0,
    });
  }

  if (storeList.length === 0) return statsMap;
  if (Array.isArray(filterStoreIds) && filterStoreIds.length === 0) return statsMap;

  const supabase = getSupabaseAdmin();
  const now = new Date();
  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const monthStartMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const earliestIso = new Date(Math.min(thirtyDaysAgoMs, monthStartMs)).toISOString();

  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('events')
      .select('store_id, type, created_at')
      .gte('created_at', earliestIso)
      .range(from, from + pageSize - 1);

    if (Array.isArray(filterStoreIds)) {
      query = query.in('store_id', filterStoreIds);
    }

    const { data: events, error: eventsError } = await query;

    if (eventsError) {
      throw new Error(`Failed to load event stats: ${eventsError.message}`);
    }

    if (!events || events.length === 0) break;

    for (const ev of events) {
      const bucket = statsMap.get(ev.store_id as string);
      if (!bucket) continue;

      const createdMs = new Date(ev.created_at as string).getTime();
      if (createdMs >= thirtyDaysAgoMs) {
        if (ev.type === 'scan') bucket.scans_30d += 1;
        else if (ev.type === 'suggest') bucket.suggestions_30d += 1;
        else if (ev.type === 'copy') bucket.copies_30d += 1;
        else if (ev.type === 'whatsapp') bucket.whatsapp_30d += 1;
      }

      if (ev.type === 'suggest' && createdMs >= monthStartMs) {
        bucket.suggestions_this_month += 1;
      }
    }

    if (events.length < pageSize) break;
  }

  return statsMap;
}

function attachStats(storeList: Store[], statsMap: Map<string, StoreStatBucket>): StoreWithStats[] {
  return storeList.map((store) => ({
    ...store,
    owner_id: store.owner_id ?? null,
    whatsapp_number: store.whatsapp_number ?? null,
    ...(statsMap.get(store.id) ?? {
      scans_30d: 0,
      suggestions_30d: 0,
      copies_30d: 0,
      whatsapp_30d: 0,
      suggestions_this_month: 0,
    }),
  }));
}

export async function listStoresWithStatsForOwner(ownerId: string): Promise<StoreWithStats[]> {
  const supabase = getSupabaseAdmin();

  const { data: stores, error: storesError } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false });

  if (storesError) {
    throw new Error(`Failed to load stores: ${storesError.message}`);
  }

  const storeList = (stores ?? []) as Store[];
  if (storeList.length === 0) return [];

  const storeIds = storeList.map((s) => s.id);
  const statsMap = await computeStoreStatsMap(storeList, storeIds);
  return attachStats(storeList, statsMap);
}

export async function listRecentEventsForStores(
  storeIds: string[],
  limit = 15,
  storesById?: Map<string, Pick<Store, 'name' | 'slug'>>
): Promise<ActivityEvent[]> {
  if (storeIds.length === 0) return [];

  const supabase = getSupabaseAdmin();

  const { data: events, error } = await supabase
    .from('events')
    .select('id, store_id, type, rating, created_at')
    .in('store_id', storeIds)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load recent events: ${error.message}`);
  }

  const rows = events ?? [];
  if (rows.length === 0) return [];

  let lookup = storesById;
  if (!lookup) {
    const { data: stores, error: storesError } = await supabase
      .from('stores')
      .select('id, name, slug')
      .in('id', storeIds);

    if (storesError) {
      throw new Error(`Failed to load stores for activity feed: ${storesError.message}`);
    }

    lookup = new Map<string, Pick<Store, 'name' | 'slug'>>();
    for (const s of stores ?? []) {
      lookup.set(s.id as string, {
        name: s.name as string,
        slug: s.slug as string,
      });
    }
  }

  return rows.map((ev) => {
    const storeInfo = lookup?.get(ev.store_id as string);
    return {
      id: Number(ev.id),
      store_id: ev.store_id as string,
      store_name: storeInfo?.name ?? 'Deleted store',
      store_slug: storeInfo?.slug ?? '',
      type: ev.type as EventType,
      rating: typeof ev.rating === 'number' ? ev.rating : null,
      created_at: ev.created_at as string,
    };
  });
}

export async function getAdminDashboardSnapshotForOwner(
  ownerId: string,
  eventLimit = 15
): Promise<{
  stores: StoreWithStats[];
  events: ActivityEvent[];
}> {
  const stores = await listStoresWithStatsForOwner(ownerId);
  if (stores.length === 0) {
    return { stores: [], events: [] };
  }

  const storesById = new Map(stores.map((s) => [s.id, { name: s.name, slug: s.slug }]));
  const events = await listRecentEventsForStores(
    stores.map((s) => s.id),
    eventLimit,
    storesById
  );
  return { stores, events };
}

function buildBreakdown(values: Array<string | null | undefined>, fallbackLabel: string): SuperAdminBreakdownItem[] {
  const buckets = new Map<string, { label: string; count: number }>();

  for (const raw of values) {
    const cleaned = raw?.trim();
    const label = cleaned && cleaned.length > 0 ? cleaned : fallbackLabel;
    const key = label.toLowerCase();
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(key, { label, count: 1 });
    }
  }

  return Array.from(buckets.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label);
  });
}

export async function getSuperAdminSnapshot(): Promise<SuperAdminSnapshot> {
  const supabase = getSupabaseAdmin();

  const [profilesRes, storesRes, recentEventsRes, capturedPaymentsRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('stores').select('*').order('created_at', { ascending: false }),
    supabase
      .from('events')
      .select('id, store_id, type, rating, created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(20),
    supabase
      .from('payments')
      .select('amount_paise, created_at')
      .eq('status', 'captured'),
  ]);

  if (profilesRes.error) {
    throw new Error(`Failed to load profiles: ${profilesRes.error.message}`);
  }
  if (storesRes.error) {
    throw new Error(`Failed to load platform stores: ${storesRes.error.message}`);
  }
  if (recentEventsRes.error) {
    throw new Error(`Failed to load platform events: ${recentEventsRes.error.message}`);
  }
  if (capturedPaymentsRes.error) {
    throw new Error(`Failed to load platform payments: ${capturedPaymentsRes.error.message}`);
  }

  const profiles = (profilesRes.data ?? []) as BrandProfile[];
  const rawStores = (storesRes.data ?? []) as Store[];
  const statsMap = await computeStoreStatsMap(rawStores, null);
  const storesWithStats = attachStats(rawStores, statsMap);

  const storeByOwnerId = new Map<string, StoreWithStats>();
  const storeById = new Map<string, StoreWithStats>();
  const unassignedStores: StoreWithStats[] = [];

  for (const store of storesWithStats) {
    storeById.set(store.id, store);
    if (store.owner_id) {
      if (!storeByOwnerId.has(store.owner_id)) {
        storeByOwnerId.set(store.owner_id, store);
      }
    } else {
      unassignedStores.push(store);
    }
  }

  const brands: SuperAdminBrandRow[] = profiles.map((profile) => ({
    profile,
    store: storeByOwnerId.get(profile.id) ?? null,
  }));

  const nowMs = Date.now();
  const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;

  let newUsers7d = 0;
  let newUsers30d = 0;
  let onboardedUsers = 0;
  let activeBrands30d = 0;
  let googleSignups = 0;
  let emailSignups = 0;
  let paidBrandsCount = 0;
  let compedBrandsCount = 0;
  let expiredBrandsCount = 0;
  let unpaidBrandsCount = 0;

  for (const row of brands) {
    const createdMs = new Date(row.profile.created_at).getTime();
    if (createdMs >= sevenDaysAgoMs) newUsers7d += 1;
    if (createdMs >= thirtyDaysAgoMs) newUsers30d += 1;
    if (row.profile.onboarding_completed) onboardedUsers += 1;
    if (row.profile.auth_provider === 'google') googleSignups += 1;
    else emailSignups += 1;

    const isOwnerSuper =
      row.profile.role === 'superadmin' && isConfiguredSuperAdminEmail(row.profile.email);
    if (!isOwnerSuper) {
      const state = getEffectivePlanState(row.profile, false);
      if (state.status === 'active') paidBrandsCount += 1;
      else if (state.status === 'comped') compedBrandsCount += 1;
      else if (state.isExpired) expiredBrandsCount += 1;
      else unpaidBrandsCount += 1;
    }

    if (
      row.store &&
      row.store.scans_30d +
        row.store.suggestions_30d +
        row.store.copies_30d +
        row.store.whatsapp_30d >
        0
    ) {
      activeBrands30d += 1;
    }
  }

  let totalRevenuePaise = 0;
  let revenue30dPaise = 0;
  for (const p of capturedPaymentsRes.data ?? []) {
    const amt = Number(p.amount_paise ?? 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    totalRevenuePaise += amt;
    if (new Date(p.created_at as string).getTime() >= thirtyDaysAgoMs) {
      revenue30dPaise += amt;
    }
  }

  let scans30d = 0;
  let suggestions30d = 0;
  let copies30d = 0;
  let whatsapp30d = 0;
  let suggestionsThisMonth = 0;

  for (const s of storesWithStats) {
    scans30d += s.scans_30d;
    suggestions30d += s.suggestions_30d;
    copies30d += s.copies_30d;
    whatsapp30d += s.whatsapp_30d;
    suggestionsThisMonth += s.suggestions_this_month;
  }

  const categorySources: Array<string | null | undefined> = brands.map(
    (b) => b.store?.category || b.profile.brand_category
  );
  for (const s of unassignedStores) {
    categorySources.push(s.category);
  }

  const locationSources: Array<string | null | undefined> = brands.map(
    (b) => b.store?.city || b.profile.city
  );
  for (const s of unassignedStores) {
    locationSources.push(s.city);
  }

  const recentEvents: ActivityEvent[] = (recentEventsRes.data ?? []).map((ev) => {
    const st = storeById.get(ev.store_id as string);
    return {
      id: Number(ev.id),
      store_id: ev.store_id as string,
      store_name: st?.name ?? 'Deleted store',
      store_slug: st?.slug ?? '',
      type: ev.type as EventType,
      rating: typeof ev.rating === 'number' ? ev.rating : null,
      created_at: ev.created_at as string,
    };
  });

  return {
    overview: {
      totalUsers: profiles.length,
      newUsers7d,
      newUsers30d,
      onboardedUsers,
      activeBrands30d,
      googleSignups,
      emailSignups,
      totalStores: storesWithStats.length,
      unassignedStoresCount: unassignedStores.length,
      scans30d,
      suggestions30d,
      copies30d,
      whatsapp30d,
      suggestionsThisMonth,
      paidBrandsCount,
      compedBrandsCount,
      expiredBrandsCount,
      unpaidBrandsCount,
      totalRevenuePaise,
      revenue30dPaise,
    },
    brands,
    unassignedStores,
    categoryBreakdown: buildBreakdown(categorySources, 'Uncategorized'),
    locationBreakdown: buildBreakdown(locationSources, 'Location not set'),
    recentEvents,
  };
}

/**
 * Aggregates raw store events into a continuous UTC day series (oldest to newest) plus all-time totals.
 */
export function buildDailyUsageSeries(
  events: Array<{ type: EventType; created_at: string }>,
  days = 14,
  now = new Date()
): { totals: BrandUsageTotals; daily: DailyUsagePoint[] } {
  const totals: BrandUsageTotals = {
    scans: 0,
    suggestions: 0,
    copies: 0,
    whatsapp: 0,
  };

  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const bucketMap = new Map<string, DailyUsagePoint>();
  const daily: DailyUsagePoint[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dayDate = new Date(todayUtc - offset * 24 * 60 * 60 * 1000);
    const key = dayDate.toISOString().slice(0, 10);
    const label = dayDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    const point: DailyUsagePoint = {
      date: key,
      label,
      scans: 0,
      suggestions: 0,
      copies: 0,
      whatsapp: 0,
    };
    bucketMap.set(key, point);
    daily.push(point);
  }

  for (const ev of events) {
    if (ev.type === 'scan') totals.scans += 1;
    else if (ev.type === 'suggest') totals.suggestions += 1;
    else if (ev.type === 'copy') totals.copies += 1;
    else if (ev.type === 'whatsapp') totals.whatsapp += 1;

    const parsed = new Date(ev.created_at);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = parsed.toISOString().slice(0, 10);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;

    if (ev.type === 'scan') bucket.scans += 1;
    else if (ev.type === 'suggest') bucket.suggestions += 1;
    else if (ev.type === 'copy') bucket.copies += 1;
    else if (ev.type === 'whatsapp') bucket.whatsapp += 1;
  }

  return { totals, daily };
}

/**
 * Loads full profile, store stats, 14-day usage chart, and 25 recent store events for a single brand account.
 */
export async function getSuperAdminBrandDetail(
  profileId: string
): Promise<SuperAdminBrandDetail | null> {
  const supabase = getSupabaseAdmin();

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', profileId)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Failed to load brand profile: ${profileError.message}`);
  }
  if (!profileData) {
    return null;
  }

  const profile = profileData as BrandProfile;

  const { data: storeData, error: storeError } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', profileId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (storeError) {
    throw new Error(`Failed to load brand store: ${storeError.message}`);
  }

  if (!storeData) {
    const payments = await listPaymentsForUser(profileId, 20);
    return {
      profile,
      store: null,
      totals: { scans: 0, suggestions: 0, copies: 0, whatsapp: 0 },
      dailyUsage14d: buildDailyUsageSeries([], 14).daily,
      recentEvents: [],
      payments,
    };
  }

  const rawStore = storeData as Store;
  const storesById = new Map([[rawStore.id, { name: rawStore.name, slug: rawStore.slug }]]);

  const allStoreEvents: Array<{ type: EventType; created_at: string }> = [];
  const loadAllEvents = async () => {
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from('events')
        .select('type, created_at')
        .eq('store_id', rawStore.id)
        .range(from, from + pageSize - 1);

      if (error) {
        throw new Error(`Failed to load store usage history: ${error.message}`);
      }
      if (!data || data.length === 0) break;
      for (const row of data) {
        allStoreEvents.push({
          type: row.type as EventType,
          created_at: row.created_at as string,
        });
      }
      if (data.length < pageSize) break;
    }
  };

  const [statsMap, recentEvents, payments] = await Promise.all([
    computeStoreStatsMap([rawStore], [rawStore.id]),
    listRecentEventsForStores([rawStore.id], 25, storesById),
    listPaymentsForUser(profileId, 20),
    loadAllEvents(),
  ]);

  const [store] = attachStats([rawStore], statsMap);
  const { totals, daily } = buildDailyUsageSeries(allStoreEvents, 14);

  return {
    profile,
    store,
    totals,
    dailyUsage14d: daily,
    recentEvents,
    payments,
  };
}
