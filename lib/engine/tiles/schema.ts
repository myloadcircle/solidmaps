/**
 * Typed binary schemas for the SolidMaps 3D twin asset chunks.
 *
 * The 3D twin is fed by pre-baked binary chunks (buildings, foliage, street
 * furniture) generated offline from Overture/OSM footprints + DEFRA LiDAR roof
 * heights and uploaded to object storage (R2). Those builds are not deployed
 * yet, so the renderer falls back to a locally generated procedural chunk (see
 * `procedural.ts`) so the scene is never empty. This module is the single
 * source of truth for the on-the-wire layout shared by the generator, the
 * loader and the renderer.
 */

/** Bump when the binary layout changes; the decoder rejects other versions. */
export const CHUNK_FORMAT_VERSION = 1;

/** Little-endian magic, "SMTW" (SolidMaps Twin). */
export const CHUNK_MAGIC = 0x57544d53;

export const ASSET_KINDS = ['building', 'tree', 'streetlight'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/**
 * Per-instance record, all in metres, relative to the chunk centre:
 *   [0] east    — metres east of the chunk centre
 *   [1] up      — metres above ground (instance origin elevation)
 *   [2] south   — metres south of the chunk centre
 *   [3] sizeX   — footprint extent along local X (east), metres
 *   [4] sizeY   — height, metres
 *   [5] sizeZ   — footprint extent along local Z (south), metres
 *   [6] rotY    — yaw, radians
 *   [7] variant — 0..1, picks colour/species
 *
 * Geometry is authored base-at-origin/height-1 (a unit box/cone/cylinder centred
 * on its own middle), so the renderer builds each instance matrix from position
 * `(east, up + sizeY / 2, south)`, yaw `rotY`, scale `(sizeX, sizeY, sizeZ)`.
 */
export const INSTANCE_FLOATS = 8;

/** Byte size of the fixed chunk header (magic, version, kind, centre, extent, count). */
export const CHUNK_HEADER_BYTES = 32;

export interface TwinChunk {
  kind: AssetKind;
  /** Chunk centre, WGS84. */
  center: { lon: number; lat: number };
  /** Ground extent of the (square) chunk, metres. */
  extentM: number;
  /** Number of instances; `data.length === count * INSTANCE_FLOATS`. */
  count: number;
  /** Flat instance records (see `INSTANCE_FLOATS`). */
  data: Float32Array;
}

export function assetKindIndex(kind: AssetKind): number {
  return ASSET_KINDS.indexOf(kind);
}

/** Serialise a chunk to the little-endian R2 wire format. */
export function encodeChunk(chunk: TwinChunk): ArrayBuffer {
  const expected = chunk.count * INSTANCE_FLOATS;
  if (chunk.data.length !== expected) {
    throw new Error(`chunk data length ${chunk.data.length} !== count * INSTANCE_FLOATS (${expected})`);
  }
  const buffer = new ArrayBuffer(CHUNK_HEADER_BYTES + chunk.data.byteLength);
  const view = new DataView(buffer);
  let offset = 0;
  view.setUint32(offset, CHUNK_MAGIC, true);
  offset += 4;
  view.setUint16(offset, CHUNK_FORMAT_VERSION, true);
  offset += 2;
  view.setUint16(offset, assetKindIndex(chunk.kind), true);
  offset += 2;
  view.setFloat64(offset, chunk.center.lon, true);
  offset += 8;
  view.setFloat64(offset, chunk.center.lat, true);
  offset += 8;
  view.setFloat32(offset, chunk.extentM, true);
  offset += 4;
  view.setUint32(offset, chunk.count, true);
  offset += 4;
  new Float32Array(buffer, offset, chunk.data.length).set(chunk.data);
  return buffer;
}

/** Parse the R2 wire format. Throws on magic/version/length mismatch. */
export function decodeChunk(buffer: ArrayBuffer): TwinChunk {
  if (buffer.byteLength < CHUNK_HEADER_BYTES) throw new Error('chunk too small for header');
  const view = new DataView(buffer);
  let offset = 0;
  const magic = view.getUint32(offset, true);
  offset += 4;
  if (magic !== CHUNK_MAGIC) throw new Error('chunk magic mismatch');
  const version = view.getUint16(offset, true);
  offset += 2;
  if (version !== CHUNK_FORMAT_VERSION) throw new Error(`chunk version ${version} unsupported`);
  const kindIndex = view.getUint16(offset, true);
  offset += 2;
  const kind = ASSET_KINDS[kindIndex];
  if (!kind) throw new Error(`chunk kind index ${kindIndex} unknown`);
  const lon = view.getFloat64(offset, true);
  offset += 8;
  const lat = view.getFloat64(offset, true);
  offset += 8;
  const extentM = view.getFloat32(offset, true);
  offset += 4;
  const count = view.getUint32(offset, true);
  offset += 4;
  const expected = count * INSTANCE_FLOATS;
  const available = (buffer.byteLength - offset) / 4;
  if (available < expected) throw new Error(`chunk truncated: ${available} floats < ${expected}`);
  // Copy out of the buffer: the R2 payload may be a SharedArrayBuffer-backed slice.
  const data = new Float32Array(buffer.slice(offset, offset + expected * 4));
  return { kind, center: { lon, lat }, extentM, count, data };
}
