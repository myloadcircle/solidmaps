/**
 * Client-side live engine for the 3D UK Twin fleet.
 *
 * The edge publishes one telemetry frame every `tick_seconds` (15s). Between frames the
 * vehicles must keep moving or the fleet visibly stalls, so this module dead-reckons each
 * vehicle forward from its last frame using the reported `speed_kph` and `bearing_deg`, then
 * snaps the result onto the vehicle's route geometry when we have it — so buses and trains
 * glide along their lanes and tracks instead of cutting across a field.
 *
 * Pure functions, no DOM: the renderer samples `MotionInterpolator.sampleAt(t)` once per
 * animation frame and moves the existing markers in place.
 */

import type { LiveTelemetryFrame, LiveTwinVehicle } from '@/shared/types';

/** Metres per degree of latitude — near-constant across the UK, so one figure is enough. */
const M_PER_DEG_LAT = 111_320;
const DEG2RAD = Math.PI / 180;

/** A vehicle is only snapped onto its route while it is within this many metres of it. */
const SNAP_TOLERANCE_M = 60;

/** Route geometry keyed by vehicle id: `[lon, lat]` pairs in GeoJSON order. */
export type VehicleRoutes = Readonly<Record<string, readonly [number, number][]>>;

export interface SnapResult {
  lat: number;
  lon: number;
  /** Heading along the snapped segment, degrees clockwise from north. */
  bearing_deg: number;
  /** Perpendicular distance from the input point to the segment, in metres. */
  distance_m: number;
}

/** Longitude degrees per metre at a given latitude (shrinks toward the poles). */
function lonMetresPerDeg(lat: number): number {
  return M_PER_DEG_LAT * Math.cos(lat * DEG2RAD);
}

/** Initial bearing from `a` to `b`, degrees clockwise from north. */
export function bearingBetween(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLon = (bLon - aLon) * DEG2RAD;
  const y = Math.sin(dLon) * Math.cos(bLat * DEG2RAD);
  const x =
    Math.cos(aLat * DEG2RAD) * Math.sin(bLat * DEG2RAD) -
    Math.sin(aLat * DEG2RAD) * Math.cos(bLat * DEG2RAD) * Math.cos(dLon);
  return (Math.atan2(y, x) / DEG2RAD + 360) % 360;
}

/** Dead-reckon a vehicle `dtSeconds` along its reported speed and heading. */
export function deadReckon(v: LiveTwinVehicle, dtSeconds: number): { lat: number; lon: number } {
  if (dtSeconds <= 0 || v.speed_kph <= 0) return { lat: v.lat, lon: v.lon };
  const distanceM = ((v.speed_kph * 1000) / 3600) * dtSeconds;
  const rad = v.bearing_deg * DEG2RAD;
  const dNorth = distanceM * Math.cos(rad);
  const dEast = distanceM * Math.sin(rad);
  return {
    lat: v.lat + dNorth / M_PER_DEG_LAT,
    lon: v.lon + dEast / lonMetresPerDeg(v.lat),
  };
}

/**
 * Snap a point onto a polyline of `[lon, lat]` pairs, returning the closest point on the
 * line (not merely the closest vertex) plus the local heading. Null for a degenerate line.
 */
export function snapToPolyline(
  lat: number,
  lon: number,
  coordinates: readonly [number, number][],
): SnapResult | null {
  if (coordinates.length < 2) return null;
  const mLon = lonMetresPerDeg(lat);
  let best: SnapResult | null = null;
  let bestSq = Infinity;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const [aLon, aLat] = coordinates[i];
    const [bLon, bLat] = coordinates[i + 1];
    // Segment ends relative to the query point, in metres on the local plane.
    const ax = (aLon - lon) * mLon;
    const ay = (aLat - lat) * M_PER_DEG_LAT;
    const abx = (bLon - aLon) * mLon;
    const aby = (bLat - aLat) * M_PER_DEG_LAT;
    const lenSq = abx * abx + aby * aby;
    // Projection of the origin onto A→B, clamped to the segment.
    let t = lenSq > 0 ? -(ax * abx + ay * aby) / lenSq : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + t * abx;
    const py = ay + t * aby;
    const distSq = px * px + py * py;
    if (distSq < bestSq) {
      bestSq = distSq;
      best = {
        lat: lat + py / M_PER_DEG_LAT,
        lon: lon + px / mLon,
        bearing_deg: bearingBetween(aLat, aLon, bLat, bLon),
        distance_m: Math.sqrt(distSq),
      };
    }
  }
  return best;
}

/**
 * Turns a sparse stream of 15s telemetry frames into a smooth 60fps fleet.
 *
 * `sampleAt(t)` dead-reckons every vehicle from the last frame to instant `t`. Extrapolation
 * is clamped to one tick, so a stale or offline feed parks the fleet at its last known
 * position instead of letting vehicles fly off across the country.
 */
export class MotionInterpolator {
  private frame: LiveTelemetryFrame | null = null;
  private routes: VehicleRoutes = {};

  /** Adopt a new telemetry frame; the previous one is discarded. */
  setFrame(frame: LiveTelemetryFrame | null): void {
    this.frame = frame;
  }

  /** Provide route polylines (`[lon, lat]` pairs) keyed by vehicle id, for lane/track snapping. */
  setRoutes(routes: VehicleRoutes): void {
    this.routes = routes;
  }

  /** The fleet at instant `atUnix`, dead-reckoned from the frame and snapped to route geometry. */
  sampleAt(atUnix: number): LiveTwinVehicle[] {
    const frame = this.frame;
    if (!frame) return [];
    const elapsed = atUnix - frame.captured_at;
    const dt = elapsed < 0 ? 0 : elapsed > frame.tick_seconds ? frame.tick_seconds : elapsed;
    const fleet: LiveTwinVehicle[] = [];
    for (const v of frame.vehicles) {
      const reckoning = deadReckon(v, dt);
      let lat = reckoning.lat;
      let lon = reckoning.lon;
      let bearing = v.bearing_deg;
      const route = this.routes[v.id];
      if (route && route.length >= 2) {
        const snap = snapToPolyline(lat, lon, route);
        if (snap && snap.distance_m <= SNAP_TOLERANCE_M) {
          lat = snap.lat;
          lon = snap.lon;
          bearing = snap.bearing_deg;
        }
      }
      fleet.push({ ...v, lat, lon, bearing_deg: bearing });
    }
    return fleet;
  }
}
