'use client';

import { useCallback, useEffect, useState } from 'react';

/** Length of the free 3D Live Twin preview, in seconds. */
export const PREVIEW_DURATION_SEC = 20;

/**
 * sessionStorage flag so the upgrade modal auto-opens at most once per app open.
 * A reload or in-app navigation within the same session must not re-pop it.
 */
const PAYWALL_SHOWN_KEY = 'sm-livetwin-paywall-shown';

function hasAutoOpenedPaywall(): boolean {
  try {
    return sessionStorage.getItem(PAYWALL_SHOWN_KEY) === '1';
  } catch {
    return false;
  }
}

function markAutoOpenedPaywall(): void {
  try {
    sessionStorage.setItem(PAYWALL_SHOWN_KEY, '1');
  } catch {
    /* storage unavailable (private mode) — fall back to per-mount behaviour */
  }
}

export interface LiveTwinPreviewState {
  /** Seconds left in the free preview; 0 once elapsed (stays at the full duration for Pro). */
  secondsRemaining: number;
  /** Live telemetry + 48-hour scrubbing are available (always true for Pro). */
  hasLiveTelemetryAccess: boolean;
  /** The free preview has run out (never true for Pro). */
  isExpired: boolean;
  /** Whether the upgrade modal is currently open. */
  isPaywallOpen: boolean;
  /** Dismiss the upgrade modal and fall back to standard map navigation. */
  closePaywall: () => void;
  /** Ask for 48-hour playback access; opens the paywall and returns false once expired. */
  requestPlaybackAccess: () => boolean;
}

/**
 * Grants non-Pro users a short window of the live 3D UK Twin (15s telemetry and
 * 48-hour scrubbing), then locks it. The upgrade modal auto-opens at most once per
 * app open (sessionStorage-gated) so it never nags; it still opens on demand when a
 * locked scrub is attempted. Pro users are never gated.
 */
export function useLiveTwinPreview(isPro: boolean): LiveTwinPreviewState {
  const [secondsRemaining, setSecondsRemaining] = useState(PREVIEW_DURATION_SEC);
  const [isPaywallOpen, setPaywallOpen] = useState(false);

  useEffect(() => {
    if (isPro) return;
    setSecondsRemaining(PREVIEW_DURATION_SEC);
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const remaining = Math.max(0, PREVIEW_DURATION_SEC - elapsed);
      setSecondsRemaining(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        if (!hasAutoOpenedPaywall()) {
          markAutoOpenedPaywall();
          setPaywallOpen(true);
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPro]);

  const hasLiveTelemetryAccess = isPro || secondsRemaining > 0;

  const requestPlaybackAccess = useCallback((): boolean => {
    if (isPro || secondsRemaining > 0) return true;
    setPaywallOpen(true);
    return false;
  }, [isPro, secondsRemaining]);

  const closePaywall = useCallback(() => setPaywallOpen(false), []);

  return {
    secondsRemaining,
    hasLiveTelemetryAccess,
    isExpired: !isPro && secondsRemaining === 0,
    isPaywallOpen,
    closePaywall,
    requestPlaybackAccess,
  };
}
