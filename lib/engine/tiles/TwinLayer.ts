/**
 * `TwinLayer` — a MapLibre custom WebGL layer that draws the 3D twin assets
 * (buildings, foliage, street furniture) as `THREE.InstancedMesh` batches.
 *
 * It shares the map's WebGL context with a `THREE.WebGLRenderer` and, each frame,
 * rebuilds the camera projection from the matrix MapLibre hands the layer. The
 * whole scene for the current anchor cell lives in one three.js space whose axes
 * are metres (x = east, y = up, z = south, relative to the snapped chunk-grid
 * anchor); a 90° rotation about X converts that Y-up space to the map's Z-up
 * mercator space, matching the canonical MapLibre + three.js convention.
 *
 * Procedural chunks stream in per grid cell via `loader.ts`; where the offline
 * `build_uk_twin.py` sweep has published real LiDAR buffers they take precedence —
 * `instanced.ts` supplies canopy and street-lamp instances as absolute WGS84 records.
 * Until either source exists the layer falls back to the procedural city, so it is
 * never empty.
 *
 * Trees fan into three UK botanical archetypes (parkland oak/chestnut, urban
 * plane/birch, hedgerow scrub) chosen from the record's height, and every crown
 * sways in the wind through a vertex-shader hook with no per-instance CPU cost.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MercatorCoordinate } from 'maplibre-gl';
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from 'maplibre-gl';
import { INSTANCE_FLOATS, ASSET_KINDS, type AssetKind, type TwinChunk } from './schema';
import {
  CHUNK_EXTENT_M,
  chunksAround,
  loadChunks,
  M_PER_DEG_LAT,
  metresPerDegLon,
  type ChunkRef,
} from './loader';
import { INSTANCED_FLOATS, instancedConfigured, loadInstancedTiles, type InstancedTile } from './instanced';
import { LiveTwinSceneUpdater } from '@/lib/engine/live/liveTwinSceneUpdater';
import { RiverGaugeInterpolator } from '@/lib/engine/live/liveTwinClient';
import {
  AnimatedRiverWaterLayer,
  THAMES_RIVER_PATCHES,
} from '@/lib/engine/environment/animatedRiverWaterLayer';
import { dayNightState, type DayNightState } from '@/lib/engine/environment/dayNight';
import { createTerrainSampler } from '@/lib/engine/terrain/ukTerrainLayer';
import type { LiveTwinVehicle, RiverGaugeReading } from '@/shared/types';

/** How brightly street lamps glow at full night (their `emissiveIntensity`). */
const LAMP_GLOW = 1.1;

/** The non-foliage kinds — built from the chunk stream with the shared unit geometry. */
type SolidAssetKind = Exclude<AssetKind, 'tree'>;

/** A loaded chunk paired with the grid cell it came from (carries its LOD level). */
interface LoadedChunk {
  ref: ChunkRef;
  chunk: TwinChunk;
}

/** Per-instance colour palettes for the solid kinds, indexed by the record's `variant` (0..1). */
const PALETTES: Record<SolidAssetKind, number[]> = {
  building: [0x9aa3af, 0x8b93a1, 0xa8b0ba, 0x7f8794, 0xb2b8c0],
  streetlight: [0x4b5563, 0x565f6b],
};

/**
 * UK tree archetypes. Band 0 is parkland broadleaf (oak/chestnut), band 1 an urban
 * street tree (plane/birch) and band 2 a hedgerow/scrub cluster. Each entry carries
 * the crown colours its instances pick from by coordinate hash.
 */
const TREE_PALETTES: number[][] = [
  [0x2f7d32, 0x3a8f3e, 0x276b2b, 0x4a9c4e, 0x357a38],
  [0x4a9c4e, 0x5aa85e, 0x3f8b45, 0x6cb26f],
  [0x276b2b, 0x2f7d32, 0x357a38, 0x1f5a24],
];

/** Height (m) at or above which a tree is a parkland broadleaf. */
const PARKLAND_MIN_M = 11;
/** Height (m) at or above which a tree is an urban street tree. */
const STREET_MIN_M = 6;

/**
 * Pick a tree's archetype from its height, with the coordinate hash breaking the
 * 5.5–6 m boundary so adjacent scrub and street trees do not band into a visible line.
 */
function treeArchetypeIndex(heightMeters: number, hash: number): number {
  if (heightMeters >= PARKLAND_MIN_M) return 0;
  if (heightMeters >= STREET_MIN_M) return 1;
  if (heightMeters >= 5.5 && hash > 0.5) return 1;
  return 2;
}

/** Deterministic 0..1 hash of a coordinate — picks species colour and crown rotation. */
function coordHash(lon: number, lat: number): number {
  const h = Math.sin(lon * 12.9898 + lat * 78.233) * 43758.5453;
  return h - Math.floor(h);
}

/** A unit sphere scaled to an ellipsoid and moved into place — one crown lobe. */
function lobe(x: number, y: number, z: number, sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 7, 5);
  geometry.scale(sx, sy, sz);
  geometry.translate(x, y, z);
  return geometry;
}

/**
 * The three archetype geometries, each authored Y-up with its base at y = 0 and a
 * footprint of about one metre radius, so the instance's `(girth, height, girth)`
 * scale maps them to the same canopy footprint the original cone had.
 */
function treeArchetypeGeometries(): THREE.BufferGeometry[] {
  // 1. Parkland oak/chestnut — multi-lobed rounded crown on a tapered trunk.
  const oakTrunk = new THREE.CylinderGeometry(0.09, 0.14, 0.42, 6);
  oakTrunk.translate(0, 0.21, 0);
  const oak = mergeGeometries([
    oakTrunk,
    lobe(0, 0.62, 0, 0.52, 0.5, 0.52),
    lobe(0.3, 0.74, 0.1, 0.4, 0.38, 0.4),
    lobe(-0.26, 0.72, -0.14, 0.38, 0.36, 0.38),
    lobe(0.06, 0.86, -0.1, 0.34, 0.32, 0.34),
  ]);

  // 2. Urban street plane/birch — slender columnar crown on a taller clear trunk.
  const planeTrunk = new THREE.CylinderGeometry(0.06, 0.1, 0.5, 6);
  planeTrunk.translate(0, 0.25, 0);
  const plane = mergeGeometries([
    planeTrunk,
    lobe(0, 0.7, 0, 0.34, 0.32, 0.34),
    lobe(0, 0.86, 0, 0.26, 0.24, 0.26),
  ]);

  // 3. Hedgerow / low scrub — low, wide, multi-tuft foliage.
  const scrubBase = new THREE.CylinderGeometry(0.06, 0.1, 0.12, 5);
  scrubBase.translate(0, 0.06, 0);
  const scrub = mergeGeometries([
    scrubBase,
    lobe(-0.34, 0.22, 0.05, 0.32, 0.26, 0.32),
    lobe(0.32, 0.2, -0.08, 0.3, 0.24, 0.3),
    lobe(0.02, 0.28, 0.16, 0.34, 0.3, 0.34),
  ]);

  return [oak, plane, scrub];
}

/** Unit geometry per solid kind, authored Y-up and height 1 (the instance scales it up). */
function kindGeometry(kind: SolidAssetKind): THREE.BufferGeometry {
  switch (kind) {
    case 'building':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'streetlight':
      return new THREE.CylinderGeometry(1, 1, 1, 6);
  }
}

function kindMaterial(kind: SolidAssetKind): THREE.Material {
  // `color` stays white so the per-instance colour passes through unmodified.
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true,
  });
  if (kind === 'streetlight') {
    // Lamps carry a warm emissive that the day/night signal lifts after dark.
    material.emissive = new THREE.Color(0xffc27a);
    material.emissiveIntensity = 0;
  }
  return material;
}

/** One foliage instance, resolved into the twin's anchor-relative metre space. */
interface FoliageRecord {
  east: number;
  south: number;
  /** Base height, metres — the tree stands on this. */
  groundY: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  rotY: number;
  color: number;
  archetype: number;
}

export interface TwinLayerOptions {
  /** Ground extent of a chunk, metres. */
  chunkExtentM?: number;
  /** Number of chunk rings loaded around the anchor (1 ⇒ 3×3 grid). */
  gridRadius?: number;
  /** Salts the procedural layout (per region/persona). */
  seed?: number;
  /** Below this zoom the twin is hidden (city-out views don't need it). */
  minZoom?: number;
}

interface MapTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** Normalised mercator placement of the anchor plus its metres→mercator scale. */
function mercatorTransform(anchor: { lon: number; lat: number }): MapTransform {
  const mc = MercatorCoordinate.fromLngLat([anchor.lon, anchor.lat], 0);
  return { x: mc.x, y: mc.y, z: mc.z, scale: mc.meterInMercatorCoordinateUnits() };
}

export class TwinLayer implements CustomLayerInterface {
  readonly id = 'solidmaps-twin';
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;

  private readonly opts: Required<TwinLayerOptions>;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly root = new THREE.Group();
  private readonly geometries = new Map<SolidAssetKind, THREE.BufferGeometry>();
  private readonly materials = new Map<SolidAssetKind, THREE.Material>();
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private liveUpdater: LiveTwinSceneUpdater | null = null;
  private terrainSampler: ((lon: number, lat: number) => number | null) | null = null;

  // Animated river water: Thames reaches whose surface rides the terrain and the EA gauges.
  private riverWater: AnimatedRiverWaterLayer | null = null;
  private readonly riverInterpolator = new RiverGaugeInterpolator();
  private riverPrecipitationMm = 0;

  // Foliage: three archetype geometries sharing one wind-driven material.
  private readonly treeGeometries: THREE.BufferGeometry[] = [];
  private readonly treeMaterial: THREE.MeshLambertMaterial;
  /** Uniforms shared by every tree archetype, so one write sways the whole canopy. */
  private readonly treeWind = { uTime: { value: 0 }, uWindSpeed: { value: 0 } };
  private readonly startedAtMs = Date.now();

  private map: MapLibreMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private transform: MapTransform = { x: 0, y: 0, z: 0, scale: 1 };
  private anchor = { lon: 0, lat: 0 };
  private anchorKey = '';
  private rebuildToken = 0;
  private disposed = false;
  private readonly onMoveEnd = () => this.setAnchor();

  // Lighting rig driven by the single day/night signal.
  private ambient: THREE.AmbientLight | null = null;
  private sun: THREE.DirectionalLight | null = null;
  /** Timeline instant for the lighting, ms since epoch; null ⇒ live wall clock. */
  private environmentAtMs: number | null = null;
  private environment: DayNightState | null = null;
  private environmentMinute = NaN;

  constructor(map: MapLibreMap, options: TwinLayerOptions = {}) {
    this.opts = {
      chunkExtentM: options.chunkExtentM ?? CHUNK_EXTENT_M,
      gridRadius: options.gridRadius ?? 1,
      seed: options.seed ?? 0,
      minZoom: options.minZoom ?? 13,
    };
    // Seed the anchor from the map so geometry is placed before the first move.
    const c = map.getCenter();
    this.anchor = { lon: c.lng, lat: c.lat };
    this.treeMaterial = createTreeMaterial(this.treeWind);
    for (const geometry of treeArchetypeGeometries()) this.treeGeometries.push(geometry);
  }

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext): void {
    this.map = map;

    const renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl as unknown as WebGLRenderingContext,
      antialias: true,
    });
    // MapLibre owns the frame; three must not clear it.
    renderer.autoClear = false;
    this.renderer = renderer;

    for (const kind of ASSET_KINDS) {
      if (kind === 'tree') continue;
      this.geometries.set(kind, kindGeometry(kind));
      this.materials.set(kind, kindMaterial(kind));
    }

    this.scene.add(this.root);
    // Rig seeded with the fixed daytime values; `updateLighting` retunes it from the
    // day/night signal each frame.
    this.ambient = new THREE.AmbientLight(0xffffff, 0.9);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.1);
    this.sun.position.set(-0.45, 1, 0.35);
    this.scene.add(this.ambient, this.sun);

    // Pin foliage and the live fleet to the rendered terrain as it loads.
    this.terrainSampler = createTerrainSampler(map);

    // The live fleet shares this scene, so it keeps the same metre-space transform and
    // zoom visibility as the twin chunks.
    this.liveUpdater = new LiveTwinSceneUpdater(
      { lon: this.anchor.lon, lat: this.anchor.lat },
      { groundHeightAt: (lon, lat) => this.terrainSampler?.(lon, lat) ?? null },
    );
    this.root.add(this.liveUpdater.getObject3D());

    // The animated river water shares this scene, so it keeps the same metre space and
    // zoom visibility; its sampler reuses the terrain cache the foliage already fills.
    this.riverWater = new AnimatedRiverWaterLayer({
      patches: THAMES_RIVER_PATCHES,
      terrainSampler: (lon, lat) => this.terrainSampler?.(lon, lat) ?? null,
    });
    this.root.add(this.riverWater.getObject3D());

    map.on('moveend', this.onMoveEnd);
    this.setAnchor(true);
  }

  onRemove(): void {
    this.map?.off('moveend', this.onMoveEnd);
    this.map = null;
    this.dispose();
  }

  render(_gl: WebGL2RenderingContext, options: CustomRenderMethodInput): void {
    const map = this.map;
    const renderer = this.renderer;
    if (!map || !renderer || this.disposed) return;

    this.root.visible = map.getZoom() >= this.opts.minZoom;
    if (!this.root.visible) return;

    this.updateLighting();
    // Drive the canopy sway from the wall clock — no per-instance CPU work.
    this.treeWind.uTime.value = (Date.now() - this.startedAtMs) / 1000;
    // Ease and draw the river water on the same clock, riding the terrain and the gauges.
    this.updateRiverWater(map);

    const canvas = map.getCanvas();
    renderer.setViewport(0, 0, canvas.width, canvas.height);

    const rotateX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const m = new THREE.Matrix4().fromArray(options.modelViewProjectionMatrix as unknown as number[]);
    const t = this.transform;
    const l = new THREE.Matrix4()
      .makeTranslation(t.x, t.y, t.z)
      .scale(new THREE.Vector3(t.scale, -t.scale, t.scale))
      .multiply(rotateX);

    this.camera.projectionMatrix = m.multiply(l);
    renderer.resetState();
    renderer.render(this.scene, this.camera);
  }

  /** Re-anchor to the chunk grid cell under the map centre, rebuilding if it moved. */
  setAnchor(force = false): void {
    const map = this.map;
    if (!map || this.disposed) return;
    const c = map.getCenter();
    const stepLat = this.opts.chunkExtentM / M_PER_DEG_LAT;
    const stepLon = this.opts.chunkExtentM / metresPerDegLon(c.lat);
    const anchor = {
      lat: Math.round(c.lat / stepLat) * stepLat,
      lon: Math.round(c.lng / stepLon) * stepLon,
    };
    const key = `${anchor.lat.toFixed(4)},${anchor.lon.toFixed(4)}`;
    if (!force && key === this.anchorKey) return;

    this.anchorKey = key;
    this.anchor = anchor;
    this.transform = mercatorTransform(anchor);
    this.liveUpdater?.setAnchor(this.anchor);
    this.riverWater?.setAnchor(this.anchor);
    // Force the lighting to re-evaluate for the new observer position.
    this.environmentMinute = NaN;
    void this.rebuild();
  }

  /**
   * Replace the live fleet drawn by the twin layer. Safe to call every animation frame
   * from the render loop — the batch is updated in place and repaints the map.
   */
  setLiveFleet(vehicles: readonly LiveTwinVehicle[]): void {
    this.liveUpdater?.update(vehicles);
    this.map?.triggerRepaint();
  }

  /**
   * Point the twin's lighting at a timeline instant (ms since epoch). Pass `null`
   * to fall back to the live wall clock. Safe to call every animation frame.
   */
  setEnvironmentTime(atMs: number | null): void {
    this.environmentAtMs = atMs;
  }

  /**
   * How hard the wind is blowing, km/h. Scales the canopy sway and its cadence; the
   * shader reads it from a shared uniform, so this is a single write for every tree.
   */
  setWindKmh(kmh: number): void {
    this.treeWind.uWindSpeed.value = Number.isFinite(kmh) ? Math.max(0, kmh) : 0;
  }

  /**
   * Adopt a fresh Environment Agency gauge feed. Safe to call whenever a telemetry frame
   * lands; the layer eases each station's level toward it as the water is drawn.
   */
  setRiverGauges(rivers: readonly RiverGaugeReading[]): void {
    this.riverInterpolator.setFrame(rivers);
  }

  /** Rain rate (mm/h) feeding the river water's surface chop. */
  setRiverWeather(precipitationMm: number): void {
    this.riverPrecipitationMm = Number.isFinite(precipitationMm) ? Math.max(0, precipitationMm) : 0;
  }

  /**
   * Ease and place the river water for this frame. Runs inside `render` so it shares the
   * twin's clock and terrain cache — the level lag lives in `RiverGaugeInterpolator`, so
   * this allocates nothing beyond the sampled gauge array.
   */
  private updateRiverWater(map: MapLibreMap): void {
    const water = this.riverWater;
    if (!water) return;
    const elapsedSec = (Date.now() - this.startedAtMs) / 1000;
    water.update({
      map,
      elapsedSec,
      rivers: this.riverInterpolator.sampleAt(elapsedSec),
      precipitationMm: this.riverPrecipitationMm,
      windKmh: this.treeWind.uWindSpeed.value,
      isNight: this.environment?.isNight ?? false,
    });
  }

  /**
   * Retune the sun/ambient lights and the street-lamp glow from the single
   * day/night signal. Recomputed only when the wall minute changes — the eye
   * cannot see the difference, and it keeps the per-frame cost at zero.
   */
  private updateLighting(): void {
    const sun = this.sun;
    const ambient = this.ambient;
    if (!sun || !ambient) return;

    const nowMs = this.environmentAtMs ?? Date.now();
    const minute = Math.floor(nowMs / 60_000);
    if (minute !== this.environmentMinute || !this.environment) {
      this.environmentMinute = minute;
      this.environment = dayNightState(nowMs, this.anchor.lat, this.anchor.lon);

      const env = this.environment;
      sun.intensity = env.sunIntensity;
      sun.color.setHex(env.sunColor);
      // Twin metre space is x = east, y = up, z = south.
      sun.position.set(env.sunDirection.east, env.sunDirection.up, env.sunDirection.south);
      ambient.intensity = env.ambientIntensity;
      ambient.color.setHex(env.ambientColor);

      const lamp = this.materials.get('streetlight');
      if (lamp instanceof THREE.MeshLambertMaterial) {
        lamp.emissiveIntensity = env.nightFactor * LAMP_GLOW;
      }
    }
  }

  private async rebuild(): Promise<void> {
    const token = ++this.rebuildToken;
    const refs = chunksAround(this.anchor, {
      extentM: this.opts.chunkExtentM,
      gridRadius: this.opts.gridRadius,
    });
    const instanced = instancedConfigured();
    const [chunks, trees, lamps] = await Promise.all([
      loadChunks(refs, this.opts.seed),
      instanced ? loadInstancedTiles('trees', this.anchor, this.opts.gridRadius) : Promise.resolve([]),
      instanced ? loadInstancedTiles('lamps', this.anchor, this.opts.gridRadius) : Promise.resolve([]),
    ]);
    if (this.disposed || token !== this.rebuildToken) return;
    this.apply(
      refs.map((ref, i) => ({ ref, chunk: chunks[i] })),
      trees,
      lamps,
    );
  }

  private apply(loaded: LoadedChunk[], trees: InstancedTile[], lamps: InstancedTile[]): void {
    this.clearMeshes();
    let instances = 0;

    // Where the offline sweep published real buffers, they displace the procedural
    // placeholders for that kind; buildings always come from the chunk stream.
    const baked = new Map<SolidAssetKind, InstancedTile[]>();
    if (lamps.some((t) => t.count > 0)) baked.set('streetlight', lamps);

    // Foliage fans into the three UK archetypes, from whichever source has data.
    const bakedTrees = trees.some((t) => t.count > 0);
    const treeMeshes = bakedTrees
      ? this.buildInstancedTrees(trees)
      : this.buildProceduralTrees(loaded.filter((l) => l.chunk.kind === 'tree'));
    for (const mesh of treeMeshes) {
      this.root.add(mesh);
      this.meshes.push(mesh);
      instances += mesh.count;
    }

    for (const kind of ASSET_KINDS) {
      if (kind === 'tree') continue;
      const geometry = this.geometries.get(kind);
      const material = this.materials.get(kind);
      if (!geometry || !material) continue;

      const tiles = baked.get(kind);
      if (tiles) {
        const mesh = this.buildInstancedMesh(kind, tiles, geometry, material);
        if (mesh.count > 0) {
          this.root.add(mesh);
          this.meshes.push(mesh);
          instances += mesh.count;
        } else {
          mesh.dispose();
        }
        continue;
      }

      const group = loaded.filter((l) => l.chunk.kind === kind);
      if (group.length === 0) continue;
      const mesh = this.buildMesh(kind, group, geometry, material);
      this.root.add(mesh);
      this.meshes.push(mesh);
      instances += mesh.count;
    }

    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[solidmaps] 3D twin: ${instances} instances from ${loaded.length} chunks`);
    }
    this.map?.triggerRepaint();
  }

  private buildMesh(
    kind: SolidAssetKind,
    group: LoadedChunk[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.InstancedMesh {
    let total = 0;
    for (const { ref, chunk } of group) total += ref.lod > 0 ? Math.ceil(chunk.count / 2) : chunk.count;

    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, total));
    // Merged multi-chunk bounds are not tight; keep it always drawable.
    mesh.frustumCulled = false;

    const mPerLon = metresPerDegLon(this.anchor.lat);
    const palette = PALETTES[kind];
    const color = new THREE.Color();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();

    let i = 0;
    for (const { ref, chunk } of group) {
      const eastOfAnchor = (chunk.center.lon - this.anchor.lon) * mPerLon;
      const southOfAnchor = (this.anchor.lat - chunk.center.lat) * M_PER_DEG_LAT;
      const stride = ref.lod > 0 ? 2 : 1;
      const d = chunk.data;
      for (let n = 0; n < chunk.count; n += stride) {
        const o = n * INSTANCE_FLOATS;
        const east = eastOfAnchor + d[o];
        const up = d[o + 1];
        const south = southOfAnchor + d[o + 2];
        const sizeY = d[o + 4];
        position.set(east, up + sizeY / 2, south);
        quaternion.setFromAxisAngle(this.upAxis, d[o + 6]);
        scale.set(d[o + 3], sizeY, d[o + 5]);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);
        color.setHex(palette[Math.min(palette.length - 1, Math.floor(d[o + 7] * palette.length))]);
        mesh.setColorAt(i, color);
        i++;
      }
    }

    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  /**
   * Build a batch from the offline compiler's buffers: each 16-byte record is an
   * absolute `[lng, lat, ground_m, height_m]`, converted into the same anchor-relative
   * metre space `buildMesh` uses. Lamps stay slim; trees fan into the archetype meshes.
   */
  private buildInstancedMesh(
    kind: SolidAssetKind,
    tiles: InstancedTile[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.InstancedMesh {
    let total = 0;
    for (const tile of tiles) total += tile.count;

    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, total));
    mesh.frustumCulled = false;

    const mPerLon = metresPerDegLon(this.anchor.lat);
    const palette = PALETTES[kind];
    const color = new THREE.Color();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();

    let i = 0;
    for (const tile of tiles) {
      const d = tile.data;
      for (let n = 0; n < tile.count; n++) {
        const o = n * INSTANCED_FLOATS;
        const sizeY = Math.max(d[o + 3], 0.5);
        const east = (d[o] - this.anchor.lon) * mPerLon;
        const south = (this.anchor.lat - d[o + 1]) * M_PER_DEG_LAT;
        position.set(east, d[o + 2] + sizeY / 2, south);
        quaternion.identity();
        scale.set(kind === 'streetlight' ? 0.15 : sizeY * 0.35, sizeY, kind === 'streetlight' ? 0.15 : sizeY * 0.35);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);
        color.setHex(palette[i % palette.length]);
        mesh.setColorAt(i, color);
        i++;
      }
    }

    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  /** R2 foliage: absolute WGS84 records, pinned to the rendered terrain where it has loaded. */
  private buildInstancedTrees(tiles: InstancedTile[]): THREE.InstancedMesh[] {
    const mPerLon = metresPerDegLon(this.anchor.lat);
    const records: FoliageRecord[] = [];
    for (const tile of tiles) {
      const d = tile.data;
      for (let n = 0; n < tile.count; n++) {
        const o = n * INSTANCED_FLOATS;
        const lon = d[o];
        const lat = d[o + 1];
        const height = Math.max(d[o + 3], 0.5);
        const hash = coordHash(lon, lat);
        const archetype = treeArchetypeIndex(height, hash);
        const palette = TREE_PALETTES[archetype];
        const girth = height * 0.35;
        records.push({
          east: (lon - this.anchor.lon) * mPerLon,
          south: (this.anchor.lat - lat) * M_PER_DEG_LAT,
          groundY: this.terrainSampler?.(lon, lat) ?? d[o + 2],
          sizeX: girth,
          sizeY: height,
          sizeZ: girth,
          rotY: hash * Math.PI * 2,
          color: palette[Math.floor(hash * palette.length) % palette.length],
          archetype,
        });
      }
    }
    return this.buildTreeMeshes(records);
  }

  /** Procedural foliage: the same treatment for the offline-sweep fallback chunks. */
  private buildProceduralTrees(group: LoadedChunk[]): THREE.InstancedMesh[] {
    if (group.length === 0) return [];
    const mPerLon = metresPerDegLon(this.anchor.lat);
    const records: FoliageRecord[] = [];
    for (const { ref, chunk } of group) {
      const eastOfAnchor = (chunk.center.lon - this.anchor.lon) * mPerLon;
      const southOfAnchor = (this.anchor.lat - chunk.center.lat) * M_PER_DEG_LAT;
      const stride = ref.lod > 0 ? 2 : 1;
      const d = chunk.data;
      for (let n = 0; n < chunk.count; n += stride) {
        const o = n * INSTANCE_FLOATS;
        const east = eastOfAnchor + d[o];
        const south = southOfAnchor + d[o + 2];
        const sizeY = Math.max(d[o + 4], 0.5);
        const lng = this.anchor.lon + east / mPerLon;
        const lat = this.anchor.lat - south / M_PER_DEG_LAT;
        const hash = coordHash(lng, lat);
        const archetype = treeArchetypeIndex(sizeY, hash);
        const palette = TREE_PALETTES[archetype];
        records.push({
          east,
          south,
          groundY: this.terrainSampler?.(lng, lat) ?? d[o + 1],
          sizeX: d[o + 3],
          sizeY,
          sizeZ: d[o + 5],
          rotY: d[o + 6],
          color: palette[Math.min(palette.length - 1, Math.floor(d[o + 7] * palette.length))],
          archetype,
        });
      }
    }
    return this.buildTreeMeshes(records);
  }

  /** Bucket the records by archetype and bake one `InstancedMesh` per non-empty bucket. */
  private buildTreeMeshes(records: FoliageRecord[]): THREE.InstancedMesh[] {
    const buckets: FoliageRecord[][] = [[], [], []];
    for (const record of records) buckets[record.archetype].push(record);

    const meshes: THREE.InstancedMesh[] = [];
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();

    for (let a = 0; a < buckets.length; a++) {
      const bucket = buckets[a];
      if (bucket.length === 0) continue;
      const mesh = new THREE.InstancedMesh(this.treeGeometries[a], this.treeMaterial, bucket.length);
      mesh.frustumCulled = false;
      for (let i = 0; i < bucket.length; i++) {
        const record = bucket[i];
        // Archetype geometry sits on its base, so the instance's y is the ground height.
        position.set(record.east, record.groundY, record.south);
        quaternion.setFromAxisAngle(this.upAxis, record.rotY);
        scale.set(record.sizeX, record.sizeY, record.sizeZ);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);
        color.setHex(record.color);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      meshes.push(mesh);
    }
    return meshes;
  }

  private clearMeshes(): void {
    for (const mesh of this.meshes) {
      this.root.remove(mesh);
      mesh.dispose();
    }
    this.meshes.length = 0;
  }

  private dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.rebuildToken++;
    this.liveUpdater?.dispose();
    this.liveUpdater = null;
    this.riverWater?.dispose();
    this.riverWater = null;
    this.clearMeshes();
    for (const geometry of this.geometries.values()) geometry.dispose();
    for (const material of this.materials.values()) material.dispose();
    for (const geometry of this.treeGeometries) geometry.dispose();
    this.treeMaterial.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.renderer?.dispose();
    this.renderer = null;
    this.scene.clear();
  }
}

/**
 * The foliage material: a Lambert material with a vertex-shader hook that sways the
 * crown (anything above the clear trunk) with the wind. Amplitude and cadence scale
 * with `uWindSpeed`, and the phase varies across the crown so a canopy ripples rather
 * than pivoting as one blade. Costs nothing per instance — it is pure GPU vertex work.
 */
function createTreeMaterial(wind: {
  uTime: { value: number };
  uWindSpeed: { value: number };
}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWindSpeed = wind.uWindSpeed;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nuniform float uWindSpeed;',
      )
      .replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'float swayWeight = smoothstep(0.30, 1.0, position.y);',
          'float swayAmp = 0.045 * clamp(uWindSpeed / 35.0, 0.0, 1.6);',
          'float swayPhase = uTime * (1.3 + 0.06 * uWindSpeed);',
          'transformed.x += sin(swayPhase + position.x * 2.5 + position.z * 2.0) * swayAmp * swayWeight;',
          'transformed.z += cos(swayPhase * 0.85 + position.z * 3.0 + position.x * 1.5) * swayAmp * 0.6 * swayWeight;',
        ].join('\n'),
      );
  };
  // One program for every archetype — the sway is uniform-driven, not per-material.
  material.customProgramCacheKey = () => 'solidmaps-tree-wind';
  return material;
}
