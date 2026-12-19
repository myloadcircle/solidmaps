import type {
  GeocodeResult,
  LatLon,
  LiveTelemetryFrame,
  ParkingResponse,
  RiverGaugeReading,
  RouteRequest,
  RouteResponse,
  SubscriptionTier,
  User,
  VehicleProfile,
} from '@/shared/types';
import type { BillingCycle, PlanId } from '@/shared/plans';

const TOKEN_KEY = 'solidmaps_token';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export const API_BASE = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '')}/api`
  : '/api';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (body as { error?: string } | null)?.error ?? `Request failed (${res.status})`,
    );
  }
  return body as T;
}

export interface BillingEntitlement {
  isPro: boolean;
  tier?: SubscriptionTier;
  token?: string;
  priceLabel: string;
}

/** Response from `POST /billing/checkout` — the hosted Stripe URL plus the resolved line item. */
export interface CheckoutSession {
  checkoutUrl: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  quantity: number;
  amountMinor: number;
  priceLabel: string;
}

/** A scoped `solidmaps-api` key and its current metering window (developer track). */
export interface ApiKeySummary {
  key: string;
  key_prefix: string;
  tier: string;
  quota: number;
  used: number;
  period_start: number;
}

export const api = {
  issueToken: (email: string) =>
    request<{ token: string; user: User }>('/auth/issue', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  getUser: () => request<User>('/auth/me'),
  /** Start a Stripe Checkout session for a catalogue plan; returns the hosted checkout URL. */
  createCheckout: (payload: {
    planId: PlanId;
    billingCycle?: BillingCycle;
    quantity?: number;
    returnUrl?: string;
  }) =>
    request<CheckoutSession>('/billing/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  /** The caller's live scoped API keys and their quota state (developer track). */
  apiKeys: () => request<{ keys: ApiKeySummary[]; quotaPeriodSeconds: number }>('/billing/api-keys'),
  /** Resolve Pro entitlement: exchange a `cs_…` session, validate a stored token, or probe anonymously. */
  billingEntitlement: (payload: { sessionId?: string; token?: string }) =>
    request<BillingEntitlement>('/billing/entitlement', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  /** Driver suggestion box (satnav rollout). */
  sendFeedback: (category: string, message: string) =>
    request<{ ok: boolean }>('/feedback', {
      method: 'POST',
      body: JSON.stringify({ category, message }),
    }),
  /** Claim SolidMaps Pro with an active TruckRoute (RevenueCat) subscription. */
  exchangeTruckroute: (appUserId: string) =>
    request<{ upgraded: boolean; pro_until: number | null; source: string }>('/entitlement/revcat', {
      method: 'POST',
      body: JSON.stringify({ app_user_id: appUserId }),
    }),
  deleteAccount: () =>
    request<{ deleted: boolean }>('/auth/account', { method: 'DELETE' }),
  geocode: (q: string) => request<GeocodeResult[]>(`/geocode?q=${encodeURIComponent(q)}`),
  planRoute: (r: RouteRequest) =>
    request<RouteResponse>('/route', { method: 'POST', body: JSON.stringify(r) }),
  parking: (lat: number, lon: number) =>
    request<ParkingResponse>(`/parking?lat=${lat}&lon=${lon}`),
  /**
   * Live 3D UK Twin telemetry. Returns the whole fleet at `at` (unix seconds) for
   * 48-hour playback scrubbing, or the current frame when omitted.
   */
  liveVehicles: (at?: number) =>
    request<LiveTelemetryFrame>(`/live/vehicles${typeof at === 'number' ? `?at=${Math.floor(at)}` : ''}`),
  /** Live Environment Agency river gauges driving the animated river water surface. */
  liveRivers: () => request<RiverGaugeReading[]>('/live/rivers'),
  vehicleProfiles: () => request<VehicleProfile[]>('/vehicle-profile'),
  saveVehicleProfile: (p: Omit<VehicleProfile, 'id' | 'user_id'>) =>
    request<VehicleProfile>('/vehicle-profile', { method: 'POST', body: JSON.stringify(p) }),
};

export type { LatLon };
