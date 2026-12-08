/**
 * Loader for the pre-baked instanced binary buffers produced by the offline
 * `build_uk_twin.py` compiler (`trees/` and `lamps/`).
 *
 * Trees and street lamps ship as tight little-endian Float32 buffers, one slippy
 * tile per file, under the same object-storage root as the chunk loader:
 *   <base>/trees/<z>/<x>/<y>.bin
 *   <base>/lamps/<z>/<x>/<y>.bin
 *
 * Every record is exactly 16 bytes (4 × Float32), so the payload maps straight
 * into a `THREE.InstancedMesh` with no JSON parsing:
 *   [0] lng      — WGS84 longitude of the instance
 *   [1] lat      — WGS84 latitude of the instance
 *   [2] ground_m — ground elevation (metres, DEFRA DTM)
 *   [3] height_m — canopy / pole height above ground (metres)
 *
 * Until `NEXT_PUBLIC_TWIN_TILE_URL` is set the loader reports "unconfigured" and
 * every tile decodes empty, so the renderer keeps its procedural placeholders.
 */

/** Floats per instance record: `[lng, lat, ground_m, height_m]`. */
export const INSTANCED_FLOATS = 4;

/** Bytes per instance record — the 16-byte stride the builder writes. */
export const INSTANCED_BYTES = INSTANCED_FLOATS * 4;

/** Slippy zoom the compiler writes (`build_uk_twin.py --zoom`). */
export const INSTANCED_ZOOM = 14;

export const INSTANCED_KINDS = ['trees', 'lamps'] as const;
export type InstancedKind = (typeof INSTANCED_KINDS)[number];

/** Object-storage root serving the pre-baked buffers (no trailing slash). */
const TILE_BASE = (process.env.NEXT_PUBLIC_TWIN_TILE_URL || '').replace(/\/+$/, '');

/** True when an object-storage root is configured, so real buffers can be fetched. */
export function instancedConfigured(): boolean {
  return TILE_BASE.length > 0;
}

export interface SlippyTile {
  z: number;
  x: number;
  y: number;
}

const EMPTY = new Float32Array(0);

/** The slippy tile containing a point at zoom `z`. */
export function slippyTileOf(lng: number, lat: number, z: number = INSTANCED_ZOOM): SlippyTile {
  const n = 2 ** z;
  const latRad = (lat * Math.PI) / 180;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n);
  const max = n - 1;
  return { z, x: Math.min(max, Math.max(0, x)), y: Math.min(max, Math.max(0, y)) };
}

/** The `(2r+1)²` tiles centred on the tile containing `center`. */
export function tilesAround(
  center: { lon: number; lat: number },
  radius = 1,
  z: number = INSTANCED_ZOOM,
): SlippyTile[] {
  const base = slippyTileOf(center.lon, center.lat, z);
  const max = 2 ** z - 1;
  const tiles: SlippyTile[] = [];
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      const x = base.x + dx;
      const y = base.y + dy;
      if (x < 0 || y < 0 || x > max || y > max) continue;
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

/** Object-storage URL for a binary instanced tile. */
export function instancedTileUrl(kind: InstancedKind, tile: SlippyTile): string {
  return `${TILE_BASE}/${kind}/${tile.z}/${tile.x}/${tile.y}.bin`;
}

/**
 * Decode a raw buffer into `[lng, lat, ground_m, height_m]` records. Throws when the
 * byte length is not a whole number of 16-byte records.
 */
export function decodeInstancedBuffer(buffer: ArrayBuffer): Float32Array {
  if (buffer.byteLength % INSTANCED_BYTES !== 0) {
    throw new Error(`instanced buffer ${buffer.byteLength} bytes is not a multiple of ${INSTANCED_BYTES}`);
  }
  // Copy out: the R2 payload may be a SharedArrayBuffer-backed slice.
  return new Float32Array(buffer.slice(0));
}

/** Bounded FIFO cache so a long pan across the UK cannot grow without limit. */
const CACHE_LIMIT = 512;
const cache = new Map<string, Float32Array>();

function remember(key: string, data: Float32Array): Float32Array {
  cache.set(key, data);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return data;
}

/** A loaded binary tile: its slippy coordinates plus the decoded records. */
export interface InstancedTile {
  tile: SlippyTile;
  /** Flat `[lng, lat, ground_m, height_m]` records; `length === count * INSTANCED_FLOATS`. */
  data: Float32Array;
  /** Number of instance records. */
  count: number;
}

function tileCacheKey(kind: InstancedKind, tile: SlippyTile): string {
  return `${kind}/${tile.z}/${tile.x}/${tile.y}`;
}

/**
 * Load one binary instanced tile. Never rejects: an unreachable bucket or an
 * unpublished key yields an empty tile so the scene still renders.
 */
export async function loadInstancedTile(kind: InstancedKind, tile: SlippyTile): Promise<InstancedTile> {
  const key = tileCacheKey(kind, tile);
  const cached = cache.get(key);
  if (cached) return { tile, data: cached, count: cached.length / INSTANCED_FLOATS };
  if (!TILE_BASE) return { tile, data: EMPTY, count: 0 };
  try {
    const res = await fetch(instancedTileUrl(kind, tile));
    if (res.ok) {
      const data = remember(key, decodeInstancedBuffer(await res.arrayBuffer()));
      return { tile, data, count: data.length / INSTANCED_FLOATS };
    }
  } catch {
    // Bucket unreachable or tile not published — fall through to an empty tile.
  }
  return { tile, data: EMPTY, count: 0 };
}

/** Load every tile around `center` for one instanced kind, in parallel. */
export function loadInstancedTiles(
  kind: InstancedKind,
  center: { lon: number; lat: number },
  radius = 1,
  z: number = INSTANCED_ZOOM,
): Promise<InstancedTile[]> {
  return Promise.all(tilesAround(center, radius, z).map((tile) => loadInstancedTile(kind, tile)));
}
