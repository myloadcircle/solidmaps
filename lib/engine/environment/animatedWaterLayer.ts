/**
 * `animatedWaterLayer` — living water over the map's own river, estuary and coastal
 * polygons.
 *
 * The repo ships no water *mesh* source (water arrives as vector `water` polygons in
 * the basemap), so a Three.js `ShaderMaterial` surface has nothing to be drawn on.
 * Instead this layer animates the water the style already draws: it overlays a
 * seamlessly tiling ripple pattern and scrolls it with `fill-translate`, so rivers,
 * the Thames, estuaries and the sea all read as moving water. Rain thickens the
 * surface (chop), wind drifts it faster, and night sinks it into the same slate the
 * rest of the city takes.
 *
 * A full Fresnel/parallax water shader with a real vertical water-level offset needs
 * a river-corridor geometry source; until that exists this is the honest, cheap
 * approximation that keeps the mobile frame budget intact.
 */

import type { Map as MapLibreMap } from 'maplibre-gl';

/** Id of the animated water overlay layer. */
export const ANIMATED_WATER_LAYER_ID = 'solidmaps-water-animated';
/** Sprite ids for the day and night ripple patterns. */
const WATER_PATTERN_DAY_ID = 'solidmaps-water-ripple-day';
const WATER_PATTERN_NIGHT_ID = 'solidmaps-water-ripple-night';
/** Edge length of the square ripple tile, px. */
const PATTERN_PX = 128;
/** Baseline ripple strength over the base water colour. */
const BASE_OPACITY = 0.28;

/** Per-frame water inputs from the environment (rain, wind, time of day). */
export interface WaterState {
  /** Rain-driven surface chop, 0..1. */
  chop: number;
  /** Wind speed, km/h — drifts the ripples. */
  windKmh: number;
  /** True at night, so the overlay cools rather than brightens. */
  isNight: boolean;
}

/**
 * MapLibre ignores `fill-color` wherever a `fill-pattern` is set, so the day/night tint
 * has to live in the pattern itself — two sprites, swapped when the light flips.
 */
const RIPPLE_DAY: [number, number, number] = [207, 230, 255];
const RIPPLE_NIGHT: [number, number, number] = [60, 92, 150];
/** Which pattern each map currently shows, so a frame only flips it on a day/night change. */
const activePattern = new WeakMap<MapLibreMap, string>();

/**
 * A seamlessly tiling ripple tile: highlights in `colour` whose alpha follows two
 * periodic wave fields, so the pattern wraps without a seam when MapLibre repeats it.
 */
function ripplePattern(colour: [number, number, number], size = PATTERN_PX): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const image = ctx.createImageData(size, size);
  const data = image.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * tau;
      const v = (y / size) * tau;
      const a = Math.sin(u * 3 + Math.sin(v * 2) * 0.9);
      const b = Math.cos(v * 3 + Math.sin(u * 2) * 0.9);
      const ripple = (a + b + 2) / 4; // 0..1, periodic over the tile
      const alpha = Math.pow(ripple, 3) * 255 * 0.55;
      const i = (y * size + x) * 4;
      data[i] = colour[0];
      data[i + 1] = colour[1];
      data[i + 2] = colour[2];
      data[i + 3] = alpha;
    }
  }
  return image;
}

/** The basemap's water fill layer, if the current style has one from a vector source. */
function findWaterLayer(
  map: MapLibreMap,
): { source: string; sourceLayer: string; index: number } | null {
  const layers = map.getStyle()?.layers ?? [];
  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i] as {
      id: string;
      type: string;
      source?: string;
      'source-layer'?: string;
    };
    if (layer.type !== 'fill' || !layer.source) continue;
    const sourceLayer = layer['source-layer'];
    const looksLikeWater = sourceLayer === 'water' || /water|ocean|sea/i.test(layer.id);
    if (looksLikeWater && sourceLayer) {
      return { source: layer.source, sourceLayer, index: i };
    }
  }
  return null;
}

/**
 * Install the animated water overlay on top of the style's water fill. Idempotent and
 * safe to call from both `style.load` and `load`; does nothing when the style has no
 * vector water layer (e.g. the raster fallback).
 */
export function setupAnimatedWater(map: MapLibreMap): void {
  try {
    if (map.getLayer(ANIMATED_WATER_LAYER_ID)) return;
    const water = findWaterLayer(map);
    if (!water) return;

    if (!map.hasImage(WATER_PATTERN_DAY_ID)) {
      const dayImage = ripplePattern(RIPPLE_DAY);
      if (!dayImage) return;
      map.addImage(WATER_PATTERN_DAY_ID, dayImage, { pixelRatio: 2 });
    }
    if (!map.hasImage(WATER_PATTERN_NIGHT_ID)) {
      const nightImage = ripplePattern(RIPPLE_NIGHT);
      if (!nightImage) return;
      map.addImage(WATER_PATTERN_NIGHT_ID, nightImage, { pixelRatio: 2 });
    }
    activePattern.set(map, WATER_PATTERN_DAY_ID);

    // Sit directly above the base water layer, so bridges and roads stay on top.
    const layers = map.getStyle()?.layers ?? [];
    const beforeId = (layers[water.index + 1] as { id?: string } | undefined)?.id;

    map.addLayer(
      {
        id: ANIMATED_WATER_LAYER_ID,
        type: 'fill',
        source: water.source,
        'source-layer': water.sourceLayer,
        paint: {
          'fill-pattern': WATER_PATTERN_DAY_ID,
          'fill-opacity': BASE_OPACITY,
          'fill-translate': [0, 0],
        },
      },
      beforeId,
    );
  } catch {
    // A locked style or a missing image — water is decorative, so skip it.
  }
}

/**
 * Advance the water surface. Cheap enough to call every animation frame: one
 * `fill-translate` write scrolls the ripples, rain lifts the chop, and night cools
 * the tint. No-ops when the overlay is not installed.
 */
export function setWaterState(map: MapLibreMap, state: WaterState, elapsedSec: number): void {
  if (!map.getLayer(ANIMATED_WATER_LAYER_ID)) return;
  try {
    const chop = Number.isFinite(state.chop) ? Math.min(1, Math.max(0, state.chop)) : 0;
    const wind = Number.isFinite(state.windKmh) ? Math.max(0, state.windKmh) : 0;

    // Drift scale rises with wind and chop; the pattern is 64 CSS px per tile.
    const drift = 0.35 + wind * 0.02 + chop * 0.6;
    const tx = ((elapsedSec * drift * 12) % 64);
    const ty = ((elapsedSec * drift * 7) % 64);
    map.setPaintProperty(ANIMATED_WATER_LAYER_ID, 'fill-translate', [tx, ty]);

    // Choppier rain reads as a busier surface; night sinks it back down.
    const opacity = (BASE_OPACITY + chop * 0.22) * (state.isNight ? 0.6 : 1);
    map.setPaintProperty(ANIMATED_WATER_LAYER_ID, 'fill-opacity', opacity);
    const pattern = state.isNight ? WATER_PATTERN_NIGHT_ID : WATER_PATTERN_DAY_ID;
    if (activePattern.get(map) !== pattern) {
      map.setPaintProperty(ANIMATED_WATER_LAYER_ID, 'fill-pattern', pattern);
      activePattern.set(map, pattern);
    }
  } catch {
    // Property update raced a style swap — retry next frame.
  }
}
