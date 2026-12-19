import type { SubscriptionTier } from './types';

/**
 * Dual-track pricing catalogue. One source of truth for the `/pricing` UI and the
 * worker's Stripe Checkout / entitlement mapping, so a price can never drift
 * between what we show and what we bill.
 *
 * Track A (driver) gates the in-app HGV routing; Track B (developer) gates the
 * metered `solidmaps-api` HGV endpoints via scoped API keys.
 */

export type PlanId = 'free' | 'solo_pro' | 'solo_lifetime' | 'fleet' | 'api_growth' | 'api_scale';
export type BillingCycle = 'monthly' | 'lifetime';
export type PlanTrack = 'driver' | 'developer';

export interface PlanDefinition {
  /** Entitlement tier this plan grants (matches `SubscriptionTier`). */
  id: PlanId;
  track: PlanTrack;
  name: string;
  tagline: string;
  features: string[];
  cta: string;
  /** Rendered as the emphasised "Most Popular" card. */
  highlighted: boolean;
  /** Shown in the pricing grid. `solo_lifetime` is a billing variant, not a card. */
  listed: boolean;
  /** Price in pence (GBP). For `fleet` this is the per-vehicle monthly price. */
  amountMinor: number;
  currency: 'GBP';
  /** `subscription` bills monthly; `one_time` is a one-off unlock; null = free / not purchasable. */
  mode: 'subscription' | 'one_time' | null;
  /** Monthly request quota provisioned on the API key (API tiers only). */
  quota?: number;
  /** True when the price multiplies by a vehicle count (Small Fleet). */
  perVehicle?: boolean;
  minQuantity?: number;
  maxQuantity?: number;
  /** One-off lifetime price (pence), when the plan offers a Lifetime switch. */
  lifetimeAmountMinor?: number;
  /** Plan id to check out when the Lifetime switch is on. */
  lifetimePlanId?: PlanId;
}

export const FLEET_MIN_VEHICLES = 5;
export const FLEET_MAX_VEHICLES = 25;

export const PRICING_HEADLINE = 'Commercial HGV Routing Without Per-Request Vendor Taxes';
export const PRICING_SUBHEAD =
  'Built on dedicated bare-metal routing infrastructure covering Great Britain and Ireland.';
export const PRICING_COVERAGE_NOTE =
  'GB & Ireland routing is live now. Europe and the rest of the world are included automatically as regions roll out — no plan changes needed.';

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    track: 'driver',
    name: 'Free Preview',
    tagline: 'Standard route previews and basic map lookup.',
    features: [
      'Standard route previews (car, van, walk)',
      'Basic address & postcode lookup',
      'Live UK map with parking intelligence',
      'No HGV dimension overrides',
    ],
    cta: 'Start Free',
    highlighted: false,
    listed: true,
    amountMinor: 0,
    currency: 'GBP',
    mode: null,
  },
  solo_pro: {
    id: 'solo_pro',
    track: 'driver',
    name: 'Solo Driver Pro',
    tagline: 'Full HGV routing for one driver across GB & Ireland.',
    features: [
      'HGV height, weight, width & axle-load routing',
      'Low-bridge avoidance & restriction warnings',
      'Multi-stop runs across GB & Ireland',
      'Live parking, ULEZ / LEZ alerts',
    ],
    cta: 'Subscribe',
    highlighted: true,
    listed: true,
    amountMinor: 999,
    currency: 'GBP',
    mode: 'subscription',
    lifetimeAmountMinor: 5999,
    lifetimePlanId: 'solo_lifetime',
  },
  solo_lifetime: {
    id: 'solo_lifetime',
    track: 'driver',
    name: 'Solo Driver Pro — Lifetime',
    tagline: 'One payment, HGV routing for life.',
    features: [],
    cta: 'Unlock Lifetime',
    highlighted: false,
    listed: false,
    amountMinor: 5999,
    currency: 'GBP',
    mode: 'one_time',
  },
  fleet: {
    id: 'fleet',
    track: 'driver',
    name: 'Small Fleet',
    tagline: 'Dispatch HGV drivers across a shared vehicle list.',
    features: [
      'Multi-vehicle dispatch',
      'Saved depot profiles',
      'Shared vehicle dimensions',
      'Priority routing',
    ],
    cta: 'Launch Fleet',
    highlighted: false,
    listed: true,
    amountMinor: 1999,
    currency: 'GBP',
    mode: 'subscription',
    perVehicle: true,
    minQuantity: FLEET_MIN_VEHICLES,
    maxQuantity: FLEET_MAX_VEHICLES,
  },
  api_growth: {
    id: 'api_growth',
    track: 'developer',
    name: 'Growth API',
    tagline: 'For products shipping HGV routing at scale.',
    features: [
      '15,000 HGV route or matrix requests / month',
      'Custom vehicle profiles',
      '99.9% uptime SLA',
      'Scoped API key with quota enforcement',
    ],
    cta: 'Get API Key',
    highlighted: true,
    listed: true,
    amountMinor: 4900,
    currency: 'GBP',
    mode: 'subscription',
    quota: 15000,
  },
  api_scale: {
    id: 'api_scale',
    track: 'developer',
    name: 'Scale / Fleet API',
    tagline: 'Batch routing and matrices for fleet platforms.',
    features: [
      '60,000 requests / month',
      'Batch distance matrices',
      'Priority support',
      'Scoped API key with quota enforcement',
    ],
    cta: 'Get Scale Key',
    highlighted: false,
    listed: true,
    amountMinor: 14900,
    currency: 'GBP',
    mode: 'subscription',
    quota: 60000,
  },
};

/** Plan ids rendered as cards in the driver track, in display order. */
export const DRIVER_PLAN_IDS: PlanId[] = ['free', 'solo_pro', 'fleet'];
/** Plan ids rendered as cards in the developer track, in display order. */
export const DEVELOPER_PLAN_IDS: PlanId[] = ['api_growth', 'api_scale'];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PLANS, value);
}

/** Resolve the plan to check out, honouring the Lifetime switch on Solo Driver Pro. */
export function resolveCheckoutPlan(planId: PlanId, billingCycle: BillingCycle): PlanDefinition {
  const plan = PLANS[planId];
  if (billingCycle === 'lifetime' && plan.lifetimePlanId) return PLANS[plan.lifetimePlanId];
  return plan;
}

export function clampVehicleQuantity(n: number): number {
  if (!Number.isFinite(n)) return FLEET_MIN_VEHICLES;
  return Math.min(FLEET_MAX_VEHICLES, Math.max(FLEET_MIN_VEHICLES, Math.round(n)));
}

/** Total price in pence for a plan at a given quantity (per-vehicle plans multiply). */
export function planQuoteMinor(plan: PlanDefinition, quantity = 1): number {
  return plan.perVehicle ? plan.amountMinor * clampVehicleQuantity(quantity) : plan.amountMinor;
}

export function formatGBPFromMinor(minor: number): string {
  return `£${(minor / 100).toFixed(2)}`;
}

/** Tiers that unlock the in-app driver features (truck routing, multi-stop). */
export function isPaidTier(tier: SubscriptionTier | string | null | undefined): boolean {
  return typeof tier === 'string' && tier !== 'free';
}

/** Tiers that grant the metered `solidmaps-api` HGV endpoints. */
export function isApiTier(tier: SubscriptionTier | string | null | undefined): boolean {
  return tier === 'api_growth' || tier === 'api_scale';
}

/** Map a legacy `'pro'` row (pre-2026 pricing) and any unknown value onto a known tier. */
export function normalizeTier(value: unknown): SubscriptionTier {
  if (value === 'pro') return 'solo_pro';
  if (isPaidTier(value as SubscriptionTier) || value === 'free') {
    return value as SubscriptionTier;
  }
  return 'free';
}

const TIER_LABELS: Record<SubscriptionTier, string> = {
  free: 'Free',
  solo_pro: 'Solo Driver Pro',
  solo_lifetime: 'Solo Driver Pro · Lifetime',
  fleet: 'Small Fleet',
  api_growth: 'Growth API',
  api_scale: 'Scale / Fleet API',
};

export function tierLabel(tier: SubscriptionTier | string | null | undefined): string {
  return TIER_LABELS[normalizeTier(tier)] ?? 'Free';
}

/** Pay-As-You-Go / x402 metered descriptor (Track B, no Stripe plan). */
export interface X402Descriptor {
  /** Per-route price in pence (£0.005 = 0.5p). */
  unitPriceMinor: number;
  unitDisplay: string;
  bulkRoutes: number;
  bulkPriceMinor: number;
  bulkDisplay: string;
  apiBase: string;
  routeEndpoint: string;
  gateUrl: string;
  /** Request/response headers the x402 flow uses. */
  paymentRequestHeader: string;
  paymentResponseHeader: string;
}

export const X402: X402Descriptor = {
  unitPriceMinor: 0.5,
  unitDisplay: '£0.005',
  bulkRoutes: 1000,
  bulkPriceMinor: 500,
  bulkDisplay: '£5 per 1,000 calls',
  apiBase: 'https://solidmaps-api.fbirele.workers.dev',
  routeEndpoint: 'https://solidmaps-api.fbirele.workers.dev/api/v1/hvg/route',
  gateUrl: 'https://gate.loadcircle.co.uk',
  paymentRequestHeader: 'X-402-Payment',
  paymentResponseHeader: 'X-402-Required',
};

/** Ready-to-run `curl` showing an HGV request with x402 payment headers. */
export function x402CurlSample(endpoint: string = X402.routeEndpoint): string {
  return [
    `curl -X POST ${endpoint} \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -H "X-API-Key: smk_live_xxxxxxxxxxxxxxxxxxxxxxxx" \\`,
    `  -H "${X402.paymentRequestHeader}: <base64-x402-payment-payload>" \\`,
    `  -d '{"origin":{"lat":51.5074,"lon":-0.1278},` +
      `"destination":{"lat":53.4808,"lon":-2.2426},` +
      `"vehicle":{"height_m":4.1,"weight_t":18,"axle_load_t":10}}'`,
  ].join('\n');
}
