/**
 * `liveTwinClient` — the client-side view of the live river-gauge feed.
 *
 * The Worker serves raw Environment Agency readings (one per station, refreshed upstream
 * every 15 minutes). This module turns them into the `InterpolatedRiverGauge` the animated
 * water renderer consumes, easing each station's level toward its latest reading so the
 * water surface rises and falls smoothly instead of snapping when a new reading lands.
 */

import type { RiverGaugeReading, RiverGaugeStage } from '@/shared/types';

/** Time constant (s) of the level easing — a station settles on a new reading in minutes. */
const EASE_TAU_SECONDS = 120;

/** A river gauge with its level eased for display, in the shape the water renderer wants. */
export interface InterpolatedRiverGauge {
  id: string;
  label: string;
  riverName: string;
  lat: number;
  lon: number;
  /** Station level in metres above its own datum, eased for display. */
  renderValueM: number;
  /** Latest raw reading, metres above the station datum. */
  levelM: number;
  stage: RiverGaugeStage;
  /** Unix seconds the eased reading was observed upstream. */
  observedAt: number;
}

interface EasedStation {
  value: number;
  target: RiverGaugeReading;
}

/**
 * Eases each station's level toward its latest reading with a first-order lag, so the
 * water surface reacts to a new gauge reading over minutes rather than jumping 15-minute
 * steps. `sampleAt` is allocation-bounded: it reuses the entry map and only rebuilds the
 * returned array.
 */
export class RiverGaugeInterpolator {
  private readonly stations = new Map<string, EasedStation>();
  private lastSampleSec: number | null = null;

  /** Adopt a fresh gauge feed. Stations missing from the feed are dropped. */
  setFrame(rivers: readonly RiverGaugeReading[]): void {
    const seen = new Set<string>();
    for (const reading of rivers) {
      seen.add(reading.id);
      const existing = this.stations.get(reading.id);
      // Adopt the reading straight away on first sight, then ease toward subsequent ones.
      if (existing) existing.target = reading;
      else this.stations.set(reading.id, { value: reading.level_m, target: reading });
    }
    for (const id of this.stations.keys()) {
      if (!seen.has(id)) this.stations.delete(id);
    }
  }

  /** Sample every station at `elapsedSec` (a monotonic clock, seconds since start). */
  sampleAt(elapsedSec: number): InterpolatedRiverGauge[] {
    const dt = this.lastSampleSec === null ? 0 : Math.max(0, elapsedSec - this.lastSampleSec);
    this.lastSampleSec = elapsedSec;
    // A zero step (first sample, or a rewound clock) snaps straight to the reading.
    const k = dt > 0 ? 1 - Math.exp(-dt / EASE_TAU_SECONDS) : 1;

    const out: InterpolatedRiverGauge[] = [];
    for (const [id, entry] of this.stations) {
      entry.value += (entry.target.level_m - entry.value) * k;
      out.push({
        id,
        label: entry.target.label,
        riverName: entry.target.riverName,
        lat: entry.target.lat,
        lon: entry.target.lon,
        renderValueM: entry.value,
        levelM: entry.target.level_m,
        stage: entry.target.stage,
        observedAt: entry.target.observed_at,
      });
    }
    return out;
  }
}
