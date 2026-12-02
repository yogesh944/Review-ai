export type EventType = 'scan' | 'suggest' | 'copy';

export type Language = 'en' | 'hi' | 'hinglish';

export interface Store {
  id: string;
  slug: string;
  name: string;
  category: string;
  city: string | null;
  google_place_id: string;
  logo_url: string | null;
  accent_color: string;
  keywords: string[];
  monthly_quota: number;
  created_at: string;
}

export interface StoreWithStats extends Store {
  scans_30d: number;
  suggestions_30d: number;
  copies_30d: number;
  suggestions_this_month: number;
}

export interface ActivityEvent {
  id: number;
  store_id: string;
  store_name: string;
  store_slug: string;
  type: EventType;
  rating: number | null;
  created_at: string;
}
