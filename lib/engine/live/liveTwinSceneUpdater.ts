/**
 * `LiveTwinSceneUpdater` — GPU-instanced meshes for the live 3D UK Twin fleet.
 *
 * The telemetry feed gives one position per vehicle every 15s; `motion.ts` dead-reckons
 * between frames into a smooth 60fps fleet. This class turns that fleet into a single
 * `THREE.InstancedMesh` of vehicle hulls placed in the same anchor-relative metre space
 * `TwinLayer` uses for the twin's buildings and foliage (x = east, y = up, z = south), so
 * the fleet lives inside the existing custom-layer scene instead of as DOM markers.
 *
 * The batch grows in steps and is disposed cleanly; `update()` allocates nothing, so the
 * render loop can call it every animation frame.
 */

import * as THREE from 'three';
import type { LiveTwinVehicle } from '@/shared/types';

/** Metres per degree of latitude — near-constant across the UK. */
const M_PER_DEG_LAT = 111_320;
const DEG2RAD = Math.PI / 180;

/** Longitude degrees per metre at a given latitude (shrinks toward the poles). */
function metresPerDegLon(lat: number): number {
  return M_PER_DEG_LAT * Math.cos(lat * DEG2RAD);
}

export interface LiveTwinSceneUpdaterOptions {
  /** Altitude offset above ground, metres, for the vehicle hulls (default 1.4). */
  vehicleGroundClearanceM?: number;
  /**
   * Ground height at a coordinate, metres, or `null` where it is unknown. Fed from
   * `queryTerrainElevation` so the fleet hugs real hills; when absent (or before the DEM
   * tile loads) the fleet rides the flat plane at its clearance height, as it did before.
   */
  groundHeightAt?: (lon: number, lat: number) => number | null;
}

/** Reallocate the instance buffer in multiples of this many vehicles. */
const CAPACITY_STEP = 128;

/** Hull colour per vehicle kind — matches the colours the DOM markers used. */
const KIND_COLORS: Record<LiveTwinVehicle['kind'], number> = {
  road: 0x38bdf8,
  transit: 0xfbbf24,
  river: 0x2dd4bf,
};

/** Long-axis multiplier, so rail and river craft read longer than a road vehicle. */
const KIND_LENGTH: Record<LiveTwinVehicle['kind'], number> = {
  road: 1,
  transit: 1.25,
  river: 1.6,
};

interface Anchor {
  lon: number;
  lat: number;
}

/**
 * Batches the sampled live fleet into one `THREE.InstancedMesh`, positioned with the same
 * metres-space transform `TwinLayer` applies to its chunks.
 */
export class LiveTwinSceneUpdater {
  private readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly groundClearanceM: number;
  private readonly groundHeightAt: ((lon: number, lat: number) => number | null) | null;

  private mesh: THREE.InstancedMesh;
  private capacity = CAPACITY_STEP;

  private anchor: Anchor;
  private mPerLon: number;

  private readonly dummy = new THREE.Object3D();
  private readonly colorScratch = new THREE.Color();

  constructor(anchor: Anchor, options: LiveTwinSceneUpdaterOptions = {}) {
    this.anchor = { lon: anchor.lon, lat: anchor.lat };
    this.mPerLon = metresPerDegLon(anchor.lat);
    this.groundClearanceM = options.vehicleGroundClearanceM ?? 1.4;
    this.groundHeightAt = options.groundHeightAt ?? null;

    this.group.name = 'solidmaps-live-twin-fleet';

    // Unit-scale vehicle hull: length along +Z (south at yaw 0), origin at ground level.
    this.geometry = new THREE.BoxGeometry(2.4, 3.0, 9.5);
    this.geometry.translate(0, 1.5, 0);
    // White base colour so the per-instance colour passes through unmodified.
    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff });

    this.mesh = this.createMesh(this.capacity);
    this.group.add(this.mesh);
  }

  /** The group to add beneath the twin layer's scene root. */
  getObject3D(): THREE.Group {
    return this.group;
  }

  /** Re-anchor to the twin layer's chunk cell, keeping the fleet in the right metre space. */
  setAnchor(anchor: Anchor): void {
    this.anchor = { lon: anchor.lon, lat: anchor.lat };
    this.mPerLon = metresPerDegLon(anchor.lat);
  }

  /** Rebuild the instance batch from the sampled fleet. Allocation-free. */
  update(vehicles: readonly LiveTwinVehicle[]): void {
    const count = vehicles.length;
    if (count > this.capacity) {
      this.capacity = Math.ceil(count / CAPACITY_STEP) * CAPACITY_STEP;
      this.group.remove(this.mesh);
      this.mesh.dispose();
      this.mesh = this.createMesh(this.capacity);
      this.group.add(this.mesh);
    }

    this.mesh.count = count;

    const anchor = this.anchor;
    const mPerLon = this.mPerLon;
    for (let i = 0; i < count; i++) {
      const v = vehicles[i];
      const east = (v.lon - anchor.lon) * mPerLon;
      const south = (anchor.lat - v.lat) * M_PER_DEG_LAT;
      // Hug the real terrain where a DEM tile has loaded; otherwise ride the flat plane.
      const ground = this.groundHeightAt?.(v.lon, v.lat) ?? 0;
      this.dummy.position.set(east, ground + this.groundClearanceM, south);
      // Bearing is clockwise degrees from north; north is -Z in the twin's metre space, so
      // the hull's +Z long axis is rotated to `PI - bearing`.
      this.dummy.rotation.set(0, Math.PI - v.bearing_deg * DEG2RAD, 0);
      this.dummy.scale.set(1, 1, KIND_LENGTH[v.kind] ?? 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);

      this.colorScratch.setHex(KIND_COLORS[v.kind] ?? KIND_COLORS.road);
      this.mesh.setColorAt(i, this.colorScratch);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  private createMesh(capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
    mesh.count = 0;
    // Bounds are re-derived per update; keep the batch always drawable.
    mesh.frustumCulled = false;
    return mesh;
  }

  dispose(): void {
    this.group.remove(this.mesh);
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
