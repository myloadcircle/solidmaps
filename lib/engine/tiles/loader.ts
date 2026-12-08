/**
 * Streaming loader for 3D twin asset chunks.
 *
 * Chunks are pre-baked offline (Overture/OSM footprints extruded with DEFRA LiDAR
 * roof heights, plus tree and street-furniture instances) and served from object
 * storage (Cloudflare R2) in the binary format defined in `schema.ts`. Until those
 * builds are published `NEXT_PUBLIC_TWIN_TILE_URL` is unset, so every chunk falls
 * back to `generateProceduralChunk` and the scene still renders.
 *
 * Chunk centres are snapped to a fixed grid, so an identical chunk key always
 * yields the same geometry: panning reuses cached chunks instead of regenerating
 * them, and the procedural city never "swims" as the camera moves.
 */

import {
  ASSET_KINDS,
  CHUNK_FORMAT_VERSION,
  decodeChunk,
  type AssetKind,
  type TwinChunk,
} from './schema';
import { DEFAULT_CHUNK_EXTENT_M, generateProceduralChunk } from './procedural';

/** Ground extent of a chunk, metres. */
export const CHUNK_EXTENT_M = DEFAULT_CHUNK_EXTENT_M;

/** Metres per degree of latitude (WGS84 mean) — good to well under a metre over a chunk. */
export const M_PER_DEG_LAT = 111320;

/** Metres per degree of longitude at a given latitude. */
export function metresPerDegLon(lat: number): number {
  return M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
}

/** Optional object-storage root serving the pre-baked chunks (no trailing slash). */
const TILE_BASE = (process.env.NEXT_PUBLIC_TWIN_TILE_URL || '').replace(/\/+$/, '');

/** A chunk to fetch: one asset kind over one grid cell. */
export interface ChunkRef {
  kind: AssetKind;
  center: { lon: number; lat: number };
  extentM: number;
  /** 0 = full detail, 1 = decimated (outer LOD ring). */
  lod: 0 | 1;
}

function snapChunkCenter(
  center: { lon: number; lat: number },
  extentM: number,
): { lon: number; lat: number } {
  const stepLat = extentM / M_PER_DEG_LAT;
  const stepLon = extentM / metresPerDegLon(center.lat);
  return {
    lat: Math.round(center.lat / stepLat) * stepLat,
    lon: Math.round(center.lon / stepLon) * stepLon,
  };
}

/**
 * Every chunk (all three asset kinds) covering the grid cell the point falls in and
 * a `gridRadius`-ring around it. Cells are snapped to the chunk grid so the same
 * world position always maps to the same chunk keys.
 */
export function chunksAround(
  center: { lon: number; lat: number },
  options: { extentM?: number; gridRadius?: number } = {},
): ChunkRef[] {
  const extentM = options.extentM ?? CHUNK_EXTENT_M;
  const gridRadius = options.gridRadius ?? 1;
  const base = snapChunkCenter(center, extentM);
  const stepLat = extentM / M_PER_DEG_LAT;
  const stepLon = extentM / metresPerDegLon(base.lat);
  const out: ChunkRef[] = [];
  for (let dx = -gridRadius; dx <= gridRadius; dx++) {
    for (let dy = -gridRadius; dy <= gridRadius; dy++) {
      const lod: 0 | 1 = Math.max(Math.abs(dx), Math.abs(dy)) >= gridRadius ? 1 : 0;
      const cellCenter = { lon: base.lon + dx * stepLon, lat: base.lat + dy * stepLat };
      for (const kind of ASSET_KINDS) out.push({ kind, center: cellCenter, extentM, lod });
    }
  }
  return out;
}

/** Object-storage URL for a chunk, or `null` when no bucket is configured. */
export function chunkUrl(ref: ChunkRef): string | null {
  if (!TILE_BASE) return null;
  const lat = ref.center.lat.toFixed(4);
  const lon = ref.center.lon.toFixed(4);
  return `${TILE_BASE}/twin/v${CHUNK_FORMAT_VERSION}/${ref.kind}/${lat}/${lon}.bin`;
}

/** Bounded FIFO cache so a long pan across the UK cannot grow without limit. */
const CACHE_LIMIT = 256;
const cache = new Map<string, TwinChunk>();

function remember(key: string, chunk: TwinChunk): TwinChunk {
  cache.set(key, chunk);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return chunk;
}

function cacheKey(ref: ChunkRef, seed: number): string {
  return `${ref.kind}:${ref.center.lat.toFixed(4)}:${ref.center.lon.toFixed(4)}:${ref.extentM}:${seed}`;
}

/**
 * Load a single chunk, preferring the pre-baked payload from R2 and falling back to
 * the local procedural generator when the bucket is unset, unreachable, or the key
 * is not published yet. Never rejects.
 */
export async function loadChunk(ref: ChunkRef, seed = 0): Promise<TwinChunk> {
  const key = cacheKey(ref, seed);
  const cached = cache.get(key);
  if (cached) return cached;

  const url = chunkUrl(ref);
  if (url) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return remember(key, decodeChunk(buf));
      }
    } catch {
      // R2 unreachable or the tile is not published — fall through to the procedural city.
    }
  }
  return remember(key, generateProceduralChunk(ref.kind, ref.center, ref.extentM, seed));
}

/** Load a batch of chunks in parallel (each with its own procedural fallback). */
export function loadChunks(refs: ChunkRef[], seed = 0): Promise<TwinChunk[]> {
  return Promise.all(refs.map((ref) => loadChunk(ref, seed)));
}
