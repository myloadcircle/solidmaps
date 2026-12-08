'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { LiveTelemetryFrame, LiveTwinVehicle, RiverGaugeReading } from '@/shared/types';

/** Refresh cadence for the live edge, in ms — matches the Worker's 15s telemetry tick. */
const LIVE_POLL_MS = 15_000;
/** History the playback scrubber can reach, in seconds (48 hours). */
export const PLAYBACK_WINDOW_SEC = 48 * 3600;

export interface LiveTwinTelemetry {
  /** Fleet to draw right now — the live edge, or the scrubbed instant. */
  vehicles: LiveTwinVehicle[];
  /** Live Environment Agency river gauges riding the same frame. */
  rivers: RiverGaugeReading[];
  /** The frame currently displayed, or null before the first fetch lands. */
  frame: LiveTelemetryFrame | null;
  /** True while following the live edge; false once scrubbed into history. */
  isLive: boolean;
  /** Instant being shown (unix seconds), or null at the live edge. */
  at: number | null;
  /** Earliest instant the scrubber can reach (48 hours ago). */
  windowStart: number;
  /** Latest instant the scrubber can reach (the live edge). */
  windowEnd: number;
  /** Jump to an instant in the 48-hour history. */
  scrub: (atUnix: number) => void;
  /** Snap back to the live edge. */
  resumeLive: () => void;
}

/**
 * Live 3D UK Twin telemetry. Polls the Worker's `/live/vehicles` feed while at the live
 * edge, and fetches a single frozen frame while scrubbed into the 48-hour history.
 * Disabled (and emptied) when the viewer has no live-telemetry access.
 */
export function useLiveTwinTelemetry(enabled: boolean): LiveTwinTelemetry {
  const [frame, setFrame] = useState<LiveTelemetryFrame | null>(null);
  const [at, setAt] = useState<number | null>(null);

  const load = useCallback(async (target: number | null) => {
    try {
      setFrame(await api.liveVehicles(target ?? undefined));
    } catch {
      // Keep the last good frame; the next tick retries, or the user resumes live.
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setFrame(null);
      setAt(null);
      return;
    }
    void load(at);
    if (at !== null) return; // Scrubbed into history — a frozen frame, no polling.
    const timer = setInterval(() => void load(null), LIVE_POLL_MS);
    return () => clearInterval(timer);
  }, [enabled, at, load]);

  const scrub = useCallback((atUnix: number) => setAt(atUnix), []);
  const resumeLive = useCallback(() => setAt(null), []);

  const now = Math.floor(Date.now() / 1000);

  return {
    vehicles: frame?.vehicles ?? [],
    rivers: frame?.rivers ?? [],
    frame,
    isLive: at === null,
    at,
    windowStart: frame?.window_start ?? now - PLAYBACK_WINDOW_SEC,
    windowEnd: frame ? frame.window_start + PLAYBACK_WINDOW_SEC : now,
    scrub,
    resumeLive,
  };
}
