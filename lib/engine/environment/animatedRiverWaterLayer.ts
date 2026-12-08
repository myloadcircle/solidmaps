/**
 * `AnimatedRiverWaterLayer` — animated WebGL2 river/estuary surfaces for the 3D twin.
 *
 * Each patch is a subdivided plane shaded by a `THREE.ShaderMaterial`: a flowing ripple
 * field, a grazing sky mix, bank and crest foam, and a stage-driven alert wash. The
 * surface lives in `TwinLayer`'s anchor-relative metre space (x = east, y = up, z =
 * south, 1 unit = 1 m) — the same space the twin's chunks and live fleet use — so its
 * height is fixed by the twin's terrain sampler and lifted by the Environment Agency
 * gauge level as the reach rises, never by MapLibre's mercator coordinates.
 *
 * Weather sets the mood: wind and rain scale the chop and flow, the day/night signal
 * darkens the water, and an `elevated`/`alert` gauge stage tints it toward a warning hue.
 */

import * as THREE from 'three';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { terrainElevationAt } from '@/lib/engine/terrain/ukTerrainLayer';
import type { InterpolatedRiverGauge } from '@/lib/engine/live/liveTwinClient';

/** Metres per degree of latitude — near-constant across the UK. */
const M_PER_DEG_LAT = 111_320;
const DEG2RAD = Math.PI / 180;

/** Depth (m) the surface always keeps above the riverbed, so a dry reach never vanishes. */
const MIN_DEPTH_M = 0.15;
/** How much of the gauge's datum-relative level lifts the water surface above that datum. */
const LEVEL_RESPONSE = 0.5;

/** Longitude degrees per metre at a given latitude (shrinks toward the poles). */
function metresPerDegLon(lat: number): number {
  return M_PER_DEG_LAT * Math.cos(lat * DEG2RAD);
}

export interface RiverPatchSpec {
  id: string;
  /** Center [lng, lat] of the river reach or estuary patch. */
  center: [number, number];
  /** Approximate patch width and length in meters. */
  widthMeters: number;
  lengthMeters: number;
  /** Flow heading in degrees clockwise from North (0 = North, 90 = East). */
  flowHeadingDeg?: number;
  /** Baseline datum elevation in meters when the gauge reads 0 m (m above sea level). */
  datumElevationM?: number;
}

export interface AnimatedRiverWaterOptions {
  /** River reach/channel patches to render as animated WebGL2 water surfaces. */
  patches: readonly RiverPatchSpec[];
  /**
   * Ground height (m) at a coordinate, or `null` where unknown — the twin layer's
   * memoised terrain sampler. When absent, each patch queries the map directly.
   */
  terrainSampler?: (lon: number, lat: number) => number | null;
}

/** The Thames reaches the twin renders water for by default. */
export const THAMES_RIVER_PATCHES: readonly RiverPatchSpec[] = [
  {
    id: 'thames_westminster',
    center: [-0.1246, 51.5007],
    widthMeters: 260,
    lengthMeters: 1400,
    flowHeadingDeg: 75,
  },
  {
    id: 'thames_canary_wharf',
    center: [-0.0195, 51.5033],
    widthMeters: 420,
    lengthMeters: 1800,
    flowHeadingDeg: 95,
  },
];

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uChopScale;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveCrest;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // The geometry is pre-rotated flat (y = up), so the wave field runs across the local
    // X axis and along the local Z (flow) axis, and relief displaces along +Y.
    float w1 = sin(pos.x * 0.28 + uTime * (1.4 + uFlowSpeed)) * cos(pos.z * 0.19 - uTime * (2.1 + uFlowSpeed));
    float w2 = sin((pos.x + pos.z) * 0.55 - uTime * 3.2);
    float disp = (w1 * 0.65 + w2 * 0.35) * uChopScale;

    pos.y += disp;
    vWaveCrest = clamp(disp / max(uChopScale, 0.001), -1.0, 1.0);

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uStageSeverity; // 0.0 normal, 0.5 elevated, 1.0 alert
  uniform float uIsNight;       // 0.0 day, 1.0 night
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyTint;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveCrest;

  // Procedural 2D ripple normal synthesis without external textures
  vec2 rippleNormal(vec2 uv, float t) {
    vec2 p = uv * 18.0;
    float nx = cos(p.x * 1.3 + t * (1.8 + uFlowSpeed)) * 0.5
             + sin(p.y * 2.1 - t * 2.6) * 0.5;
    float ny = sin(p.x * 1.9 - t * 2.2) * 0.5
             + cos(p.y * 1.6 + t * (1.5 + uFlowSpeed)) * 0.5;
    return normalize(vec2(nx, ny));
  }

  void main() {
    // Flow scrolls the ripple field downstream along the channel axis.
    vec2 flowUv = vec2(vUv.x, vUv.y - uTime * (0.08 + uFlowSpeed * 0.06));
    vec2 n = rippleNormal(flowUv, uTime);

    // Bank edge proximity (0 at river banks, 1 in mid-channel)
    float edgeX = min(vUv.x, 1.0 - vUv.x) * 2.0;
    float channelMask = smoothstep(0.0, 0.28, edgeX);

    // The twin renders through a bare projection matrix, so there is no metre-space eye
    // to build a true Fresnel from. A constant grazing sky mix, modulated by the ripple
    // normal, gives the same read: water takes more sky where its surface faces up.
    float skyMix = clamp(0.42 + n.x * 0.12 + n.y * 0.08, 0.0, 0.62);

    vec3 baseWater = mix(uShallowColor, uDeepColor, channelMask);
    vec3 litWater = mix(baseWater, uSkyTint, skyMix);

    // Subtle alert tint when the Environment Agency gauge reaches elevated/alert stage
    vec3 alertTint = vec3(0.94, 0.45, 0.22);
    litWater = mix(litWater, alertTint, uStageSeverity * 0.28);

    // Shoreline & crest foam
    float bankFoam = (1.0 - smoothstep(0.0, 0.11, edgeX)) * (0.55 + 0.45 * sin(vUv.y * 42.0 - uTime * 4.0));
    float crestFoam = smoothstep(0.55, 1.0, vWaveCrest) * 0.25;
    float foam = clamp(bankFoam + crestFoam, 0.0, 0.75);

    vec3 foamColor = mix(vec3(0.88, 0.94, 0.98), vec3(0.22, 0.32, 0.44), uIsNight * 0.65);
    vec3 finalColor = mix(litWater + vec3(n.x, n.y, 0.0) * 0.06, foamColor, foam);

    // Darken water at night so sky/lamps read naturally
    float nightDim = mix(1.0, 0.42, uIsNight);
    float alpha = clamp(0.76 + channelMask * 0.16 + foam * 0.08, 0.0, 0.96);

    gl_FragColor = vec4(finalColor * nightDim, alpha);
  }
`;

interface Anchor {
  lon: number;
  lat: number;
}

interface PatchRuntime {
  spec: RiverPatchSpec;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  /** Local metre offset of the patch centre from the layer anchor (recomputed on re-anchor). */
  east: number;
  south: number;
  /** Flow heading applied as a Y rotation in the twin's metre space. */
  headingRad: number;
}

/** Squared distance between two coordinates in metres, for nearest-gauge selection. */
function squaredMetres(aLon: number, aLat: number, bLon: number, bLat: number, mPerLon: number): number {
  const east = (aLon - bLon) * mPerLon;
  const south = (aLat - bLat) * M_PER_DEG_LAT;
  return east * east + south * south;
}

/**
 * Pairs the twin's rendered terrain elevation with an animated WebGL2 water surface driven
 * by Environment Agency river gauge levels and Open-Meteo weather.
 */
export class AnimatedRiverWaterLayer {
  private readonly group = new THREE.Group();
  private readonly patches: PatchRuntime[] = [];
  private readonly terrainSampler: ((lon: number, lat: number) => number | null) | null;

  private anchor: Anchor = { lon: 0, lat: 0 };
  private mPerLon = M_PER_DEG_LAT;

  constructor(options: AnimatedRiverWaterOptions) {
    this.terrainSampler = options.terrainSampler ?? null;
    this.group.name = 'solidmaps-animated-river-water';

    for (const spec of options.patches) {
      const geometry = new THREE.PlaneGeometry(spec.widthMeters, spec.lengthMeters, 24, 24);
      // Lay the plane flat so its local +Y is up in the twin's metre space; its long axis
      // then runs along local -Z (north at yaw 0).
      geometry.rotateX(-Math.PI / 2);

      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uFlowSpeed: { value: 0.5 },
          uChopScale: { value: 0.12 },
          uStageSeverity: { value: 0 },
          uIsNight: { value: 0 },
          uDeepColor: { value: new THREE.Color(0x0f3b5c) },
          uShallowColor: { value: new THREE.Color(0x2b7a9b) },
          uSkyTint: { value: new THREE.Color(0x93c5fd) },
        },
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `river-patch-${spec.id}`;
      mesh.frustumCulled = false;
      this.group.add(mesh);

      this.patches.push({
        spec,
        mesh,
        material,
        east: 0,
        south: 0,
        headingRad: -THREE.MathUtils.degToRad(spec.flowHeadingDeg ?? 90),
      });
    }
  }

  /** The group to add beneath the twin layer's scene root. */
  getObject3D(): THREE.Group {
    return this.group;
  }

  /** Re-anchor to the twin layer's chunk cell, keeping the patches in the right metre space. */
  setAnchor(anchor: Anchor): void {
    this.anchor = { lon: anchor.lon, lat: anchor.lat };
    this.mPerLon = metresPerDegLon(anchor.lat);
    for (const patch of this.patches) {
      const [lng, lat] = patch.spec.center;
      patch.east = (lng - this.anchor.lon) * this.mPerLon;
      patch.south = (this.anchor.lat - lat) * M_PER_DEG_LAT;
      patch.mesh.rotation.set(0, patch.headingRad, 0);
    }
  }

  /**
   * Call per animation frame with elapsed time (seconds), the eased river gauges, and the
   * current weather/night state. Each patch rides the terrain under its centre and is
   * lifted by its nearest station's gauge level.
   */
  update(params: {
    map: MapLibreMap;
    elapsedSec: number;
    rivers: readonly InterpolatedRiverGauge[];
    precipitationMm: number;
    windKmh: number;
    isNight: boolean;
  }): void {
    const { map, elapsedSec, rivers, precipitationMm, windKmh, isNight } = params;

    const windFactor = THREE.MathUtils.clamp(windKmh / 45, 0.1, 1.5);
    const rainFactor = THREE.MathUtils.clamp(precipitationMm / 6, 0, 1.0);
    const baseChop = 0.08 + windFactor * 0.16 + rainFactor * 0.18;
    const baseFlow = 0.35 + windFactor * 0.55;

    for (const patch of this.patches) {
      const [lng, lat] = patch.spec.center;

      // Ground height from the twin's terrain sampler — the same elevation the foliage and
      // live fleet ride — falling back to the map's DEM, then to the patch's datum.
      const sampled = this.terrainSampler
        ? this.terrainSampler(lng, lat)
        : terrainElevationAt(map, lng, lat);
      const groundY = sampled ?? patch.spec.datumElevationM ?? 0;

      // Station datums differ, so a global "highest level" is meaningless; drive each patch
      // from its own nearest gauge instead.
      const gauge = nearestGauge(lng, lat, rivers, this.mPerLon);
      const stageSeverity = gauge?.stage === 'alert' ? 1.0 : gauge?.stage === 'elevated' ? 0.5 : 0.0;

      // Water rises off the patch datum as the gauge level climbs above it, never below bed.
      const datum = patch.spec.datumElevationM ?? groundY;
      const waterY = Math.max(groundY + MIN_DEPTH_M, datum + (gauge?.renderValueM ?? 0) * LEVEL_RESPONSE);

      patch.mesh.position.set(patch.east, waterY, patch.south);

      patch.material.uniforms.uTime.value = elapsedSec;
      patch.material.uniforms.uFlowSpeed.value = baseFlow + stageSeverity * 0.85;
      patch.material.uniforms.uChopScale.value = baseChop + stageSeverity * 0.12;
      patch.material.uniforms.uStageSeverity.value = stageSeverity;
      patch.material.uniforms.uIsNight.value = isNight ? 1.0 : 0.0;
    }
  }

  dispose(): void {
    for (const patch of this.patches) {
      this.group.remove(patch.mesh);
      patch.mesh.geometry.dispose();
      patch.material.dispose();
    }
    this.patches.length = 0;
  }
}

/** The gauge nearest a coordinate, or `null` when the feed is empty. */
function nearestGauge(
  lon: number,
  lat: number,
  rivers: readonly InterpolatedRiverGauge[],
  mPerLon: number,
): InterpolatedRiverGauge | null {
  let best: InterpolatedRiverGauge | null = null;
  let bestDist = Infinity;
  for (const river of rivers) {
    const dist = squaredMetres(lon, lat, river.lon, river.lat, mPerLon);
    if (dist < bestDist) {
      bestDist = dist;
      best = river;
    }
  }
  return best;
}
