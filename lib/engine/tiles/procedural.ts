/**
 * Deterministic procedural generator for 3D twin chunks.
 *
 * This is the fallback used whenever no pre-baked chunk is available (the LiDAR
 * / Overture builds that will live in R2 are not uploaded yet). It fabricates a
 * city-like layout around the requested centre so the 3D scene renders
 * immediately and is stable for a given chunk key — the same centre always
 * yields the same geometry, so panning back reproduces the view instead of
 * flickering.
 */

import { INSTANCE_FLOATS, type AssetKind, type TwinChunk } from './schema';

/** Default ground extent of a chunk, metres. */
export const DEFAULT_CHUNK_EXTENT_M = 2000;

/** Per-kind instance caps — keeps the phone GPU's geometry buffer well under budget. */
export const CHUNK_CAPS: Record<AssetKind, number> = {
  building: 600,
  tree: 700,
  streetlight: 400,
};

/** Small deterministic PRNG (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix the chunk key so neighbouring chunks get different content. */
function hashSeed(kind: AssetKind, lon: number, lat: number, seed: number): number {
  const parts = [kind, Math.round(lon * 1000), Math.round(lat * 1000), seed | 0];
  let h = 2166136261 >>> 0;
  for (const part of parts) {
    const str = String(part);
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    }
  }
  return h >>> 0;
}

function packChunk(
  kind: AssetKind,
  center: { lon: number; lat: number },
  extentM: number,
  records: number[],
): TwinChunk {
  const count = records.length / INSTANCE_FLOATS;
  return { kind, center, extentM, count, data: Float32Array.from(records) };
}

function generateBuildings(
  center: { lon: number; lat: number },
  extentM: number,
  rng: () => number,
): number[] {
  const cell = 40;
  const half = extentM / 2;
  const cols = Math.max(1, Math.floor(extentM / cell));
  const out: number[] = [];
  for (let ix = 0; ix < cols && out.length / INSTANCE_FLOATS < CHUNK_CAPS.building; ix++) {
    for (let iz = 0; iz < cols && out.length / INSTANCE_FLOATS < CHUNK_CAPS.building; iz++) {
      if (rng() > 0.42) continue; // leave gaps so streets/parks show through
      const east = -half + (ix + 0.5) * cell + (rng() - 0.5) * cell * 0.4;
      const south = -half + (iz + 0.5) * cell + (rng() - 0.5) * cell * 0.4;
      const sizeX = 8 + rng() * 18;
      const sizeZ = 8 + rng() * 18;
      const sizeY = 5 + rng() * rng() * 42; // mostly low-rise, a few towers
      const rotY = Math.round(rng() * 4) * (Math.PI / 2);
      out.push(east, 0, south, sizeX, sizeY, sizeZ, rotY, rng());
    }
  }
  return out;
}

function generateTrees(
  center: { lon: number; lat: number },
  extentM: number,
  rng: () => number,
): number[] {
  void center;
  const out: number[] = [];
  for (let i = 0; i < CHUNK_CAPS.tree; i++) {
    const east = (rng() - 0.5) * extentM;
    const south = (rng() - 0.5) * extentM;
    const radius = 1.4 + rng() * 2.6;
    const height = 5 + rng() * 7;
    out.push(east, 0, south, radius, height, radius, rng() * Math.PI * 2, rng());
  }
  return out;
}

function generateStreetlights(
  center: { lon: number; lat: number },
  extentM: number,
  rng: () => number,
): number[] {
  void center;
  const out: number[] = [];
  for (let i = 0; i < CHUNK_CAPS.streetlight; i++) {
    const east = (rng() - 0.5) * extentM;
    // Snap to 40 m road lines so the lamps read as kerbside furniture.
    const south = Math.round(((rng() - 0.5) * extentM) / 40) * 40;
    const height = 6 + rng() * 3;
    out.push(east, 0, south, 0.16, height, 0.16, 0, rng());
  }
  return out;
}

/**
 * Build a procedural chunk of `kind` centred on `center`. Deterministic in
 * `(kind, center, seed)`. `seed` lets callers salt the layout (e.g. per region).
 */
export function generateProceduralChunk(
  kind: AssetKind,
  center: { lon: number; lat: number },
  extentM = DEFAULT_CHUNK_EXTENT_M,
  seed = 0,
): TwinChunk {
  const rng = mulberry32(hashSeed(kind, center.lon, center.lat, seed));
  const records =
    kind === 'building'
      ? generateBuildings(center, extentM, rng)
      : kind === 'tree'
        ? generateTrees(center, extentM, rng)
        : generateStreetlights(center, extentM, rng);
  return packChunk(kind, center, extentM, records);
}
