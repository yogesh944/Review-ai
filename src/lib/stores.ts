import { getSupabaseAdmin } from './supabase';
import type { ActivityEvent, EventType, Store, StoreWithStats } from './types';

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

export async function listStoresWithStats(): Promise<StoreWithStats[]> {
  const supabase = getSupabaseAdmin();

  const { data: stores, error: storesError } = await supabase
    .from('stores')
    .select('*')
    .order('created_at', { ascending: false });

  if (storesError) {
    throw new Error(`Failed to load stores: ${storesError.message}`);
  }

  const storeList = (stores ?? []) as Store[];
  if (storeList.length === 0) return [];

  const now = new Date();
  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const monthStartMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const earliestIso = new Date(Math.min(thirtyDaysAgoMs, monthStartMs)).toISOString();

  const statsMap = new Map<
    string,
    { scans_30d: number; suggestions_30d: number; copies_30d: number; suggestions_this_month: number }
  >();

  for (const store of storeList) {
    statsMap.set(store.id, {
      scans_30d: 0,
      suggestions_30d: 0,
      copies_30d: 0,
      suggestions_this_month: 0,
    });
  }

  // Paginate in 1000-row chunks so high-volume stores stay accurate.
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data: events, error: eventsError } = await supabase
      .from('events')
      .select('store_id, type, created_at')
      .gte('created_at', earliestIso)
      .range(from, from + pageSize - 1);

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
      }

      if (ev.type === 'suggest' && createdMs >= monthStartMs) {
        bucket.suggestions_this_month += 1;
      }
    }

    if (events.length < pageSize) break;
  }

  return storeList.map((store) => ({
    ...store,
    ...(statsMap.get(store.id) ?? {
      scans_30d: 0,
      suggestions_30d: 0,
      copies_30d: 0,
      suggestions_this_month: 0,
    }),
  }));
}

export async function listRecentEvents(
  limit = 15,
  storesById?: Map<string, Pick<Store, 'name' | 'slug'>>
): Promise<ActivityEvent[]> {
  const supabase = getSupabaseAdmin();

  const { data: events, error } = await supabase
    .from('events')
    .select('id, store_id, type, rating, created_at')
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
      .select('id, name, slug');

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

export async function getAdminDashboardSnapshot(eventLimit = 15): Promise<{
  stores: StoreWithStats[];
  events: ActivityEvent[];
}> {
  const stores = await listStoresWithStats();
  const storesById = new Map<string, Pick<Store, 'name' | 'slug'>>();
  for (const store of stores) {
    storesById.set(store.id, { name: store.name, slug: store.slug });
  }
  const events = await listRecentEvents(eventLimit, storesById);
  return { stores, events };
}
