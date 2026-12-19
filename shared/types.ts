/**
 * Entitlement tiers. Driver & Fleet plans gate the in-app truck routing; the API
 * tiers gate the metered `solidmaps-api` HGV endpoints via scoped API keys.
 * `free` is the anonymous/preview tier; `solo_lifetime` is a one-off purchase with
 * no expiry. The legacy `'pro'` value (pre-2026 pricing) maps to `solo_pro`.
 */
export type SubscriptionTier =
  | 'free'
  | 'solo_pro'
  | 'solo_lifetime'
  | 'fleet'
  | 'api_growth'
  | 'api_scale';
export type VehicleType = 'car' | 'van' | 'hgv' | 'motorcycle';
export type FuelType = 'petrol' | 'diesel' | 'electric' | 'hybrid' | 'hydrogen' | 'other';
export type Mode = 'walk' | 'transit' | 'car' | 'truck';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface User {
  id: string;
  email: string;
  subscription_tier: SubscriptionTier;
}

export interface VehicleProfile {
  id: string;
  user_id: string;
  vehicle_type: VehicleType;
  max_height_meters: number | null;
  gross_weight_kg: number | null;
  axle_count: number | null;
  fuel_type: FuelType | null;
  emissions_class: string | null;
}

export interface RouteRequest {
  origin: LatLon;
  destination: LatLon;
  mode: Mode;
  vehicle_id?: string;
  /** Pro multi-stop: intermediate stops between origin and destination (max 8). */
  waypoints?: LatLon[];
}

export interface RouteWarning {
  type: 'ulez' | 'bridge' | 'traffic' | 'toll' | 'info';
  title: string;
  detail: string;
  point?: LatLon;
}

export interface RouteGeometry {
  coordinates: [number, number][];
}

export interface RouteStep {
  instruction: string;
  distance_meters: number;
  /** Maneuver point as [lon, lat], when the engine provides it. */
  location?: [number, number];
  /** Cumulative metres from route origin to this step's maneuver point. */
  distance_from_start?: number;
}

export interface RouteResponse {
  provider: string;
  mode: Mode;
  distance_meters: number;
  duration_seconds: number;
  geometry: RouteGeometry | null;
  steps: RouteStep[];
  warnings: RouteWarning[];
  commercial: boolean;
}

export interface GeocodeResult {
  id: string;
  text: string;
  lat: number;
  lon: number;
}

export interface ParkingZone {
  id: string;
  name: string;
  lat: number;
  lon: number;
  radius_m: number;
  max_stay_minutes: number | null;
  paid: boolean;
  rate_per_hour: number | null;
  restrictions: string[];
  distance_m: number;
}

export interface ParkingResponse {
  zones: ParkingZone[];
  availability: unknown;
}

/** A moving asset in the Live 3D UK Twin: a road vehicle, a train, or a river bus. */
export type LiveTwinVehicleKind = 'road' | 'transit' | 'river';

export interface LiveTwinVehicle {
  id: string;
  /** Corridor the vehicle is running, e.g. "M4 · London → Reading". */
  label: string;
  kind: LiveTwinVehicleKind;
  lat: number;
  lon: number;
  /** Heading in degrees clockwise from north. */
  bearing_deg: number;
  speed_kph: number;
}

/** Flood-monitoring stage classification for a river gauge, derived from its level. */
export type RiverGaugeStage = 'normal' | 'elevated' | 'alert';

/**
 * One Environment Agency river-gauge reading, joined to its station metadata. Levels are
 * metres above the station's own datum (EA publish `mASD`/`mAOD`), so they are comparable
 * only within a station — never across stations.
 */
export interface RiverGaugeReading {
  /** Station reference / notation, e.g. "1029TH". */
  id: string;
  /** Human-readable station label. */
  label: string;
  /** River the station monitors, e.g. "River Dikler". */
  riverName: string;
  lat: number;
  lon: number;
  /** Latest stage, metres above the station datum. */
  level_m: number;
  /** Typical high end of the station's range, metres (null when unpublished). */
  typicalRangeHigh_m: number | null;
  /** Typical low end of the station's range, metres (null when unpublished). */
  typicalRangeLow_m: number | null;
  /** Runoff classification derived from `level_m` against the typical range. */
  stage: RiverGaugeStage;
  /** Unix seconds the reading was observed. */
  observed_at: number;
}

/** One telemetry frame: the whole simulated fleet at an instant, on the live 15s cadence. */
export interface LiveTelemetryFrame {
  /** Unix seconds this frame represents, snapped to `tick_seconds`. */
  captured_at: number;
  /** Seconds between frames — the feed's "live 15s" resolution. */
  tick_seconds: number;
  /** Earliest instant the 48-hour playback window reaches back to (unix seconds). */
  window_start: number;
  vehicles: LiveTwinVehicle[];
  /**
   * Live Environment Agency river gauges at the same instant, driving the animated river
   * water surface. Environment state rather than a per-tick sample, so playback frames
   * carry the current gauges too.
   */
  rivers: RiverGaugeReading[];
}
