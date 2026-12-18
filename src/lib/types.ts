export type EventType = 'scan' | 'suggest' | 'copy' | 'whatsapp';

export type Language = 'en' | 'hi' | 'hinglish';

export type UserRole = 'brand' | 'superadmin';

export type AuthProvider = 'google' | 'email';

export type PlanStatus = 'unpaid' | 'active' | 'comped' | 'expired' | 'cancelled';

export type MembershipId = 'silver' | 'gold' | 'platinum';

export type BillingInterval = '1m' | '6m' | '1y' | '2y';

export type PlanTier =
  | 'silver_1m'
  | 'silver_6m'
  | 'silver_1y'
  | 'silver_2y'
  | 'gold_1m'
  | 'gold_6m'
  | 'gold_1y'
  | 'gold_2y'
  | 'platinum_1m'
  | 'platinum_6m'
  | 'platinum_1y'
  | 'platinum_2y'
  | 'monthly_1m'
  | 'half_yearly_6m'
  | 'annual_1y';

export interface MembershipEntitlements {
  membershipId: MembershipId;
  membershipName: string;
  monthlyQuota: number;
  maxStores: number;
  allowedLanguages: Language[];
  whatsappCareEnabled: boolean;
  customQrBrandingEnabled: boolean;
  prioritySupport: boolean;
}

export type PaymentStatus = 'created' | 'captured' | 'failed' | 'refunded';

export interface BrandProfile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  auth_provider: AuthProvider;
  brand_name: string | null;
  brand_category: string | null;
  city: string | null;
  country: string | null;
  role: UserRole;
  onboarding_completed: boolean;
  last_seen_at: string | null;
  created_at: string;
  plan_status?: PlanStatus;
  plan_tier?: PlanTier | null;
  plan_expires_at?: string | null;
  paid_at?: string | null;
  razorpay_customer_id?: string | null;
}

export interface EffectivePlanState {
  hasAccess: boolean;
  status: PlanStatus | 'superadmin';
  planTier: PlanTier | null;
  expiresAt: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isComped: boolean;
}

export interface PaymentRecord {
  id: string;
  user_id: string;
  plan_tier: PlanTier;
  amount_paise: number;
  currency: string;
  duration_days: number;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  status: PaymentStatus;
  signature_verified: boolean;
  verified_via: string | null;
  granted_from: string | null;
  granted_until: string | null;
  error_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface Store {
  id: string;
  owner_id: string | null;
  slug: string;
  name: string;
  category: string;
  city: string | null;
  google_place_id: string;
  whatsapp_number: string | null;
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
  whatsapp_30d: number;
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

export interface SuperAdminBrandRow {
  profile: BrandProfile;
  store: StoreWithStats | null;
}

export interface SuperAdminBreakdownItem {
  label: string;
  count: number;
}

export interface SuperAdminOverview {
  totalUsers: number;
  newUsers7d: number;
  newUsers30d: number;
  onboardedUsers: number;
  activeBrands30d: number;
  googleSignups: number;
  emailSignups: number;
  totalStores: number;
  unassignedStoresCount: number;
  scans30d: number;
  suggestions30d: number;
  copies30d: number;
  whatsapp30d: number;
  suggestionsThisMonth: number;
  paidBrandsCount: number;
  compedBrandsCount: number;
  expiredBrandsCount: number;
  unpaidBrandsCount: number;
  totalRevenuePaise: number;
  revenue30dPaise: number;
}

export interface SuperAdminSnapshot {
  overview: SuperAdminOverview;
  brands: SuperAdminBrandRow[];
  unassignedStores: StoreWithStats[];
  categoryBreakdown: SuperAdminBreakdownItem[];
  locationBreakdown: SuperAdminBreakdownItem[];
  recentEvents: ActivityEvent[];
}

export interface DailyUsagePoint {
  date: string;
  label: string;
  scans: number;
  suggestions: number;
  copies: number;
  whatsapp: number;
}

export interface BrandUsageTotals {
  scans: number;
  suggestions: number;
  copies: number;
  whatsapp: number;
}

export interface SuperAdminBrandDetail {
  profile: BrandProfile;
  store: StoreWithStats | null;
  totals: BrandUsageTotals;
  dailyUsage14d: DailyUsagePoint[];
  recentEvents: ActivityEvent[];
  payments: PaymentRecord[];
}
