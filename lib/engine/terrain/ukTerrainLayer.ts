/**
 * `ukTerrainLayer` — MapLibre 3D terrain and hillshade relief for the UK.
 *
 * Registers a `raster-dem` source and turns on `map.setTerrain`, then drops a
 * subtle `hillshade` layer under the roads and building extrusions so the UK's
 * hills and valleys actually read. The DEM root is our own Terrarium archive
 * (`NEXT_PUBLIC_TERRAIN_URL`, built by scripts/build_terrarium_dem.py) when it is
 * configured; otherwise it falls back to the keyless public AWS Terrain Tiles
 * archive so relief renders everywhere without any first-party deployment.
 *
 * `createTerrainSampler` exposes the rendered elevation back to the 3D twin so
 * trees, lamps and the live fleet can be pinned to the real ground instead of a
 * flat plane, falling back to the baked `ground_m` where a DEM tile has not
 * loaded yet.
 */

import type { Map as MapLibreMap } from 'maplibre-gl';

/** Source id for the SolidMaps UK DEM (its own archive when configured, else the open one). */
export const UK_DEM_SOURCE_ID = 'solidmaps-uk-dem';
/** Id of the relief layer added beneath the roads and buildings. */
export const HILLSHADE_LAYER_ID = 'solidmaps-hillshade';

/**
 * Keyless public Terrarium DEM archive (AWS Open Data "Terrain Tiles"). Used when no
 * first-party DEM root is configured, so terrain renders immediately everywhere in the UK.
 */
export const OPEN_TERRARIUM_TILES =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

/** Terrain exaggeration — a touch above 1 so UK hills read without cartooning. */
export const TERRAIN_EXAGGERATION = 1.15;

/** Relief strength and tints (day values; `applyHillshadeNightLighting` darkens them). */
const HILLSHADE_EXAGGERATION = 0.35;
const HILLSHADE_SHADOW_DAY = '#1e293b';
const HILLSHADE_SHADOW_NIGHT = '#05070d';
const HILLSHADE_HIGHLIGHT_DAY = '#f8fafc';
const HILLSHADE_HIGHLIGHT_NIGHT = '#2a3a52';

/** First-party DEM root (no trailing slash), or '' to use the open fallback. */
const TERRAIN_URL = (process.env.NEXT_PUBLIC_TERRAIN_URL || '').replace(/\/+$/, '');

/** The tile template the DEM source should use — first-party R2, else open Terrarium. */
export function demTiles(): string[] {
  return TERRAIN_URL ? [`${TERRAIN_URL}/terrain/{z}/{x}/{y}.png`] : [OPEN_TERRARIUM_TILES];
}

/**
 * Register the raster-dem source and enable 3D terrain, then add the hillshade relief.
 * Idempotent, and safe to call from both `style.load` and `load` (the style can be
 * replaced out from under us, so the source may need re-adding).
 */
export function setupTerrain(map: MapLibreMap): void {
  try {
    if (!map.getSource(UK_DEM_SOURCE_ID)) {
      map.addSource(UK_DEM_SOURCE_ID, {
        type: 'raster-dem',
        tiles: demTiles(),
        tileSize: 256,
        encoding: 'terrarium',
        maxzoom: 14,
        attribution: 'Terrain © Mapzen / AWS Open Data',
      });
    }
    map.setTerrain({ source: UK_DEM_SOURCE_ID, exaggeration: TERRAIN_EXAGGERATION });
  } catch {
    // Terrain is decorative — never let a DEM failure take down the map.
  }
  addHillshade(map);
}

/**
 * Insert the hillshade relief below the first road or label layer, so it shades the
 * land while roads and building extrusions stay crisply on top. Falls back to the top
 * of the stack when the style has no line/symbol layers.
 */
function addHillshade(map: MapLibreMap): void {
  if (map.getLayer(HILLSHADE_LAYER_ID) || !map.getSource(UK_DEM_SOURCE_ID)) return;
  try {
    const layers = map.getStyle()?.layers ?? [];
    const beforeId = layers.find((l) => l.type === 'line' || l.type === 'symbol')?.id;
    map.addLayer(
      {
        id: HILLSHADE_LAYER_ID,
        type: 'hillshade',
        source: UK_DEM_SOURCE_ID,
        paint: {
          'hillshade-exaggeration': HILLSHADE_EXAGGERATION,
          'hillshade-shadow-color': HILLSHADE_SHADOW_DAY,
          'hillshade-highlight-color': HILLSHADE_HIGHLIGHT_DAY,
        },
      },
      beforeId,
    );
  } catch {
    // Some styles lock layer order — relief is decorative, so skip it.
  }
}

/** Re-tint the relief for the day/night signal; at night the shading sinks into slate. */
export function applyHillshadeNightLighting(map: MapLibreMap, isNight: boolean): void {
  if (!map.getLayer(HILLSHADE_LAYER_ID)) return;
  try {
    map.setPaintProperty(
      HILLSHADE_LAYER_ID,
      'hillshade-shadow-color',
      isNight ? HILLSHADE_SHADOW_NIGHT : HILLSHADE_SHADOW_DAY,
    );
    map.setPaintProperty(
      HILLSHADE_LAYER_ID,
      'hillshade-highlight-color',
      isNight ? HILLSHADE_HIGHLIGHT_NIGHT : HILLSHADE_HIGHLIGHT_DAY,
    );
  } catch {
    // Layer removed mid-flight — nothing to retint.
  }
}

/**
 * Sample the rendered terrain elevation at a coordinate, in metres. Returns `null`
 * when terrain is off or the DEM tile covering that point has not loaded yet, so
 * callers can fall back to a baked ground height.
 */
export function terrainElevationAt(map: MapLibreMap, lon: number, lat: number): number | null {
  try {
    const height = map.queryTerrainElevation([lon, lat]);
    return typeof height === 'number' && Number.isFinite(height) ? height : null;
  } catch {
    return null;
  }
}

/**
 * A memoised terrain sampler in ~110 m cells. `queryTerrainElevation` walks the loaded
 * DEM tiles, so caching by position keeps the per-frame cost near-zero when thousands
 * of foliage instances are pinned to the ground on the same rebuild.
 */
export function createTerrainSampler(map: MapLibreMap): (lon: number, lat: number) => number | null {
  const cache = new Map<string, number | null>();
  const LIMIT = 4096;
  return (lon, lat) => {
    const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    if (cache.has(key)) return cache.get(key) ?? null;
    const height = terrainElevationAt(map, lon, lat);
    if (cache.size >= LIMIT) cache.clear();
    cache.set(key, height);
    return height;
  };
}
