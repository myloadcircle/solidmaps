/**
 * `atmosphereController` — the British sky dome and horizon haze for the 3D twin.
 *
 * The map's far plane used to end in a hard tile edge. This module blends the sky
 * into an atmospheric horizon instead: it drives `Map.setSky()` from the single
 * day/night signal plus the current rain rate, so clear daylight, golden hour,
 * overcast rain-mist and deep night each get their own sky and the distant skyline
 * melts into haze rather than popping.
 *
 * The four curated looks are no longer switched between — they are blended
 * continuously. A daylight weight eases night into clear day, a golden weight warms
 * the horizon through the low-sun band, and a rain weight pulls the whole sky toward
 * overcast mist, so a scrubbed timeline slides through dusk instead of stepping.
 *
 * MapLibre 6 folded its old `setFog` into the sky specification, so the fog *is*
 * the sky here: `fog-color` (which requires 3D terrain to have any effect),
 * `fog-ground-blend` and `horizon-fog-blend` carry what the brief called fog
 * `range` — darker, thicker mist toward the horizon on wet or dark frames.
 */

import type { Map as MapLibreMap, SkySpecification } from 'maplibre-gl';
import type { DayNightState } from './dayNight';

/** How long MapLibre takes to tween a sky property when it changes, ms. */
const SKY_TRANSITION_MS = 1200;
/** Minimum interval between pushed sky updates, ms — bounds per-frame churn. */
const ATMOSPHERE_UPDATE_INTERVAL_MS = 250;
/** Sun elevation (deg) at which the horizon is warmest. */
const GOLDEN_PEAK_DEG = 2;
/** Sun elevation (deg) either side of the peak over which the warmth fades out. */
const GOLDEN_SPAN_DEG = 9;
/** Rain rate (mm/h) at which the sky is fully overcast mist. */
const RAIN_FULL_MM = 4;

/** A full sky+horizon look. Blend knobs follow MapLibre's 0..1 sky spec ranges. */
interface SkyPalette {
  sky: string;
  horizon: string;
  fog: string;
  /** How far the fog reaches over the terrain: 0 = map centre, 1 = horizon. */
  fogGroundBlend: number;
  /** How much the fog colour beats the horizon colour: 0 = horizon only, 1 = fog only. */
  horizonFogBlend: number;
  /** Sky-to-horizon colour blend: 1 = fully blended at the sky's middle. */
  skyHorizonBlend: number;
  /** Atmosphere visibility: 1 = visible, 0 = hidden. */
  atmosphereBlend: number;
}

/** Clear UK daylight — the pale, slightly cool horizon blue of a settled day. */
const CLEAR_DAY: SkyPalette = {
  sky: '#88c6fc',
  horizon: '#e6f0fa',
  fog: '#d7e6f4',
  fogGroundBlend: 0.5,
  horizonFogBlend: 0.6,
  skyHorizonBlend: 0.8,
  atmosphereBlend: 0.8,
};

/** Golden hour — a warm sun low on a cooling sky. */
const GOLDEN_HOUR: SkyPalette = {
  sky: '#6f8fc4',
  horizon: '#f0b072',
  fog: '#e6c49c',
  fogGroundBlend: 0.6,
  horizonFogBlend: 0.8,
  skyHorizonBlend: 0.75,
  atmosphereBlend: 0.9,
};

/** Overcast / rainy mist — cool slate haze pulled low and thick. */
const OVERCAST_RAIN: SkyPalette = {
  sky: '#8296ab',
  horizon: '#b9c6d3',
  fog: '#c2cdd8',
  fogGroundBlend: 0.9,
  horizonFogBlend: 0.95,
  skyHorizonBlend: 0.9,
  atmosphereBlend: 1,
};

/** Deep twilight — near-black sky with a faintly warm horizon glow over the lamps. */
const NIGHT: SkyPalette = {
  sky: '#060b14',
  horizon: '#141a28',
  fog: '#0a1220',
  fogGroundBlend: 0.65,
  horizonFogBlend: 0.7,
  skyHorizonBlend: 0.85,
  atmosphereBlend: 0.9,
};

/** The atmosphere inputs — the day/night signal plus the current rain rate. */
export interface AtmosphereState {
  /** Sun elevation above the horizon, degrees. */
  sunElevationDeg: number;
  /** True once the sun is below the horizon. */
  isNight: boolean;
  /** 0 in full day, 1 in full night — the smooth weight the sky blends on. */
  nightFactor: number;
  /** Rain rate, mm/h. 0 when dry. */
  precipitationMm: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function hexToRgb(hex: string): [number, number, number] {
  const num = parseInt(hex.replace('#', ''), 16);
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t));
}

/** Blend two looks field-wise — colours by channel, blend knobs by value. */
function blendPalette(a: SkyPalette, b: SkyPalette, t: number): SkyPalette {
  return {
    sky: lerpHex(a.sky, b.sky, t),
    horizon: lerpHex(a.horizon, b.horizon, t),
    fog: lerpHex(a.fog, b.fog, t),
    fogGroundBlend: round3(lerp(a.fogGroundBlend, b.fogGroundBlend, t)),
    horizonFogBlend: round3(lerp(a.horizonFogBlend, b.horizonFogBlend, t)),
    skyHorizonBlend: round3(lerp(a.skyHorizonBlend, b.skyHorizonBlend, t)),
    atmosphereBlend: round3(lerp(a.atmosphereBlend, b.atmosphereBlend, t)),
  };
}

/** Build the atmosphere inputs from the shared day/night signal and a rain rate. */
export function atmosphereState(env: DayNightState, precipitationMm = 0): AtmosphereState {
  return {
    sunElevationDeg: env.sunElevationDeg,
    isNight: env.isNight,
    nightFactor: clamp01(env.nightFactor),
    precipitationMm: Number.isFinite(precipitationMm) ? Math.max(0, precipitationMm) : 0,
  };
}

/**
 * Blend the four curated looks into the single look for the current state. Pure
 * and continuous, so a scrubbed sun slides through dusk rather than stepping.
 */
function atmospherePalette(state: AtmosphereState): SkyPalette {
  // Night → clear day. `nightFactor` is already smooth through the twilight band.
  const daylightFactor = clamp01(1 - state.nightFactor);
  // Warmth peaks just above the horizon and fades out either side of it.
  const golden =
    clamp01(1 - Math.abs(state.sunElevationDeg - GOLDEN_PEAK_DEG) / GOLDEN_SPAN_DEG) *
    daylightFactor;
  const rainFactor = clamp01(state.precipitationMm / RAIN_FULL_MM);

  const daylightPalette = blendPalette(NIGHT, CLEAR_DAY, daylightFactor);
  const warmPalette = blendPalette(daylightPalette, GOLDEN_HOUR, golden);
  return blendPalette(warmPalette, OVERCAST_RAIN, rainFactor);
}

/** The `SkySpecification` for a blended look. Every property tweens on change. */
function skyFromPalette(palette: SkyPalette): SkySpecification {
  const transition = { duration: SKY_TRANSITION_MS };
  return {
    'sky-color': palette.sky,
    'sky-color-transition': transition,
    'horizon-color': palette.horizon,
    'horizon-color-transition': transition,
    'fog-color': palette.fog,
    'fog-color-transition': transition,
    'fog-ground-blend': palette.fogGroundBlend,
    'fog-ground-blend-transition': transition,
    'horizon-fog-blend': palette.horizonFogBlend,
    'horizon-fog-blend-transition': transition,
    'sky-horizon-blend': palette.skyHorizonBlend,
    'sky-horizon-blend-transition': transition,
    'atmosphere-blend': palette.atmosphereBlend,
    'atmosphere-blend-transition': transition,
  };
}

/**
 * The `SkySpecification` for an atmosphere state. Pure, so it can be unit-checked
 * without a map, and every property carries the same transition so changes tween.
 */
export function atmosphereSky(state: AtmosphereState): SkySpecification {
  return skyFromPalette(atmospherePalette(state));
}

/** Per-map change gate — the last pushed signature and when it went out. */
const gate = new WeakMap<MapLibreMap, { appliedMs: number; signature: string }>();

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Apply the atmosphere to a live map. Throttled to `ATMOSPHERE_UPDATE_INTERVAL_MS`
 * and change-gated, so a 60fps caller only pushes a new sky when the blended look
 * actually moves. Non-throwing — the sky is decorative, so a style mid-swap must
 * never take down the map.
 */
export function applyAtmosphere(
  map: MapLibreMap,
  state: AtmosphereState,
  atMs: number = nowMs(),
): void {
  const prev = gate.get(map);
  if (prev && atMs - prev.appliedMs < ATMOSPHERE_UPDATE_INTERVAL_MS) return;

  const palette = atmospherePalette(state);
  const signature = JSON.stringify(palette);
  if (prev && prev.signature === signature) return;

  try {
    map.setSky(skyFromPalette(palette));
    gate.set(map, { appliedMs: atMs, signature });
  } catch {
    // Style without a sky slot, or a mid-swap style — leave the map alone and
    // let the next call retry.
  }
}

/** Drop the change gate (tests, or a fresh style the sky must be re-pushed onto). */
export function resetAtmosphere(map: MapLibreMap): void {
  gate.delete(map);
}
