'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MapView } from '@/components/SolidMap';
import RoutePlanner from '@/components/RoutePlanner';
import ActiveNavigation from '@/components/ActiveNavigation';
import VehicleProfileManager from '@/components/VehicleProfileManager';
import Onboarding, { hasSeenOnboarding } from '@/components/Onboarding';
import RolloutAnnouncement, {
  SuggestionSheet,
  hasSeenRollout,
  markRolloutSeen,
} from '@/components/RolloutAnnouncement';
import { useAuth } from '@/lib/auth';
import { api, setToken } from '@/lib/api';
import type { BridgeCheck } from '@/lib/bridges';
import { useSolidMapsPro } from '@/lib/useSolidMapsPro';
import { useLiveTwinPreview, PREVIEW_DURATION_SEC } from '@/lib/useLiveTwinPreview';
import { useLiveTwinTelemetry } from '@/lib/useLiveTwinTelemetry';
import LiveTwinProModal from '@/components/LiveTwinProModal';
import { LiveTwinCountdownPill, TimeTravelNudge } from '@/components/LiveTwinPanel';
import { PlaybackTimelineScrubber } from '@/components/PlaybackTimelineScrubber';
import type { LatLon, Mode, ParkingZone, RouteResponse } from '@/shared/types';

const SolidMap = dynamic(() => import('@/components/SolidMap').then((m) => m.SolidMap), { ssr: false });

/** "Try Time-Travel" hint window inside the 60-second preview, in seconds elapsed. */
const NUDGE_FROM_SEC = 10;
const NUDGE_UNTIL_SEC = 45;

export default function Home() {
  const { user, login, logout, loading, refresh } = useAuth();
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [bridgeCheck, setBridgeCheck] = useState<BridgeCheck | null>(null);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [showVehicles, setShowVehicles] = useState(false);
  const [email, setEmail] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  // Whether the map is actually visible — the intro fly-in waits for this so it is never
  // played behind the onboarding overlay.
  const [mapRevealed, setMapRevealed] = useState(false);
  const [showRollout, setShowRollout] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [proToast, setProToast] = useState(false);
  const mapRef = useRef<MapView | null>(null);
  const lastPlanRef = useRef<{ origin: LatLon; destination: LatLon; mode: Mode; vehicle_id?: string } | null>(null);

  // Pro entitlement + the free 60-second 3D Live Twin preview, and its telemetry feed.
  const pro = useSolidMapsPro();
  const preview = useLiveTwinPreview(pro.isPro);
  const twin = useLiveTwinTelemetry(preview.hasLiveTelemetryAccess);

  // Mid-preview (0:10–0:45) we nudge first-time users toward the 48-hour scrubber.
  const previewElapsedSec = PREVIEW_DURATION_SEC - preview.secondsRemaining;
  const showTimeTravelNudge =
    !pro.isPro &&
    preview.secondsRemaining > 0 &&
    previewElapsedSec >= NUDGE_FROM_SEC &&
    previewElapsedSec < NUDGE_UNTIL_SEC;

  // Scrubbing the 48-hour history is a Pro feature; the free preview window grants it too.
  const handleScrub = useCallback(
    (at: number): boolean => {
      if (!preview.requestPlaybackAccess()) return false;
      twin.scrub(at);
      return true;
    },
    [preview, twin],
  );

  const finishOnboarding = useCallback(() => {
    setShowOnboarding(false);
    setMapRevealed(true);
  }, []);

  // Onboarding shows once, shortly after first load. Returning users skip it, so their map
  // is revealed straight away and the intro fly-in plays immediately after the tiles load.
  useEffect(() => {
    if (hasSeenOnboarding()) {
      setMapRevealed(true);
      return;
    }
    const t = setTimeout(() => setShowOnboarding(true), 350);
    return () => clearTimeout(t);
  }, []);

  // Satnav rollout announcement: once per device, after onboarding (not stacked on it).
  useEffect(() => {
    if (showOnboarding) return;
    if (hasSeenRollout()) return;
    const t = setTimeout(() => setShowRollout(true), 600);
    return () => clearTimeout(t);
  }, [showOnboarding]);

  // Returning from Stripe checkout: confirm the membership landed, then clean the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('upgrade') !== 'success') return;
    refresh().then((next) => {
      if (next?.subscription_tier === 'pro') setProToast(true);
    });
    params.delete('upgrade');
    const qs = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [refresh]);

  // Returning from Stripe Checkout: exchange the `cs_…` session for a signed token, then clean the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('checkout_session_id');
    if (!sessionId) return;
    api
      .billingEntitlement({ sessionId })
      .then(async (entitlement) => {
        if (entitlement.token) setToken(entitlement.token);
        if (entitlement.isPro) {
          await refresh();
          setProToast(true);
        }
      })
      .catch(() => {
        // The Stripe webhook still syncs Pro shortly after; don't block the UI on this.
      })
      .finally(() => {
        params.delete('checkout_session_id');
        const qs = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
      });
  }, [refresh]);

  const handleMapReady = useCallback((map: MapView) => {
    mapRef.current = map;
  }, []);

  const handlePlanned = useCallback(
    (plan: { origin: LatLon; destination: LatLon; mode: Mode; vehicle_id?: string }) => {
      lastPlanRef.current = plan;
    },
    [],
  );

  const handleReroute = useCallback((from: LatLon) => {
    const plan = lastPlanRef.current;
    if (!plan) return;
    api
      .planRoute({ origin: from, destination: plan.destination, mode: plan.mode, vehicle_id: plan.vehicle_id })
      .then(setRoute)
      .catch(() => {
        // Keep the old route on screen if the replan fails.
      });
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-900 font-sans text-slate-100">
      <SolidMap
        route={route}
        parkingZones={parkingZones}
        liveFrame={twin.frame}
        liveAt={twin.at}
        revealed={mapRevealed}
        onMapReady={handleMapReady}
      />

      {showOnboarding && <Onboarding onDone={finishOnboarding} />}

      {!showOnboarding && showRollout && (
        <RolloutAnnouncement
          onClose={() => {
            markRolloutSeen();
            setShowRollout(false);
          }}
          onSuggest={() => {
            markRolloutSeen();
            setShowRollout(false);
            setShowSuggest(true);
          }}
        />
      )}
      {showSuggest && <SuggestionSheet onClose={() => setShowSuggest(false)} />}

      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-700/50 bg-slate-900/80 px-4 py-2 backdrop-blur">
        <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15">
            <svg viewBox="0 0 512 512" className="h-4 w-4 text-sky-400" aria-hidden="true">
              <path
                d="M256 88c-66 0-120 54-120 120 0 90 120 216 120 216s120-126 120-216c0-66-54-120-120-120zm0 164a44 44 0 1 1 0-88 44 44 0 0 1 0 88z"
                fill="currentColor"
              />
            </svg>
          </span>
          <span className="text-slate-100">
            solid<span className="text-sky-400">maps</span>
          </span>
        </h1>
        <div className="flex items-center gap-2">
          {loading ? null : user ? (
            <>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  user.subscription_tier === 'pro' ? 'bg-amber-400 text-slate-900' : 'bg-slate-700'
                }`}
              >
                {user.subscription_tier.toUpperCase()}
              </span>
              {user.subscription_tier === 'pro' && (
                <button
                  onClick={() => setShowVehicles((v) => !v)}
                  className="rounded-lg border border-slate-600 px-2 py-1 text-xs"
                >
                  Vehicle
                </button>
              )}
              <button onClick={logout} className="rounded-lg border border-slate-600 px-2 py-1 text-xs">
                Log out
              </button>
              <button
                onClick={() => {
                  if (!confirm('Delete your account and all vehicle profiles? This cannot be undone.')) return;
                  api
                    .deleteAccount()
                    .then(() => {
                      setNotice(null);
                      logout();
                    })
                    .catch(() => setNotice('Account deletion failed — check your connection and try again.'));
                }}
                className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-500 hover:border-rose-800 hover:text-rose-400"
                aria-label="Delete account"
              >
                Delete
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = email.trim();
                if (!value) return;
                setAuthError(null);
                login(value).catch(() => setAuthError('Sign-in failed'));
              }}
              className="flex items-center gap-1"
            >
              {authError && <span className="text-xs text-rose-400">{authError}</span>}
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="email"
                className="w-32 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs"
              />
              <button type="submit" className="rounded-lg bg-sky-600 px-2 py-1 text-xs font-semibold">
                Sign in
              </button>
            </form>
          )}
        </div>
      </header>

      {proToast && (
        <div
          role="status"
          className="absolute left-1/2 top-16 z-40 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/50 bg-slate-900/95 p-3 text-xs text-emerald-200 shadow-xl backdrop-blur"
        >
          <span className="flex-1">You&rsquo;re Pro — truck routing and vehicle profiles are unlocked.</span>
          <button
            onClick={() => setProToast(false)}
            aria-label="Close"
            className="px-1 text-emerald-200/60 hover:text-emerald-100"
          >
            ✕
          </button>
        </div>
      )}

      {notice && (
        <div
          role="alert"
          className="absolute left-1/2 top-16 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl border border-rose-500/50 bg-slate-900/95 p-3 text-xs text-rose-200 shadow-xl backdrop-blur"
        >
          <div className="flex items-center gap-2">
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice(null)} aria-label="Close" className="px-1 text-rose-200/60 hover:text-rose-100">
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute left-3 top-14 z-20 flex flex-col items-start gap-2">
        {!pro.isPro && preview.secondsRemaining > 0 && (
          <LiveTwinCountdownPill
            secondsRemaining={preview.secondsRemaining}
            onUpgrade={() =>
              pro.startUpgrade().catch(() =>
                setNotice('Could not start checkout right now. Please try again.'),
              )}
          />
        )}
        {showTimeTravelNudge && <TimeTravelNudge />}
        <PlaybackTimelineScrubber
          at={twin.at}
          windowStart={twin.windowStart}
          windowEnd={twin.windowEnd}
          isLive={twin.isLive}
          onScrub={handleScrub}
          onResumeLive={twin.resumeLive}
        />
      </div>

      {route && (
        <ActiveNavigation
          key={`${route.provider}-${route.mode}-${route.distance_meters}`}
          route={route}
          map={mapRef.current}
          bridgeCheck={bridgeCheck}
          onClose={() => setRoute(null)}
          onReroute={handleReroute}
        />
      )}

      {showVehicles && user?.subscription_tier === 'pro' && (
        <VehicleProfileManager onClose={() => setShowVehicles(false)} />
      )}

      <RoutePlanner
        onRoute={setRoute}
        parkingZones={parkingZones}
        onParkingZones={setParkingZones}
        onPlanned={handlePlanned}
        onBridgeCheck={setBridgeCheck}
      />
      <div className="absolute bottom-4 right-4 z-10 flex items-center gap-3 rounded-md border border-gray-800 bg-gray-900/90 px-3 py-1.5 font-mono text-xs text-gray-400 shadow-lg">
        <a
          href="#whats-new"
          onClick={(e) => {
            e.preventDefault();
            setShowRollout(true);
          }}
          className="hover:text-slate-200"
        >
          What’s new
        </a>
        <span aria-hidden="true">·</span>
        <a href="/privacy.html" className="hover:text-slate-200">Privacy</a>
        <span aria-hidden="true">·</span>
        <a href="/terms.html" className="hover:text-slate-200">Terms</a>
        <span aria-hidden="true">·</span>
        <a href="https://play.google.com/store/apps/developer?id=Loadcircle" target="_blank" rel="noopener" className="hover:text-slate-200">More apps</a>
      </div>
      <LiveTwinProModal
        isOpen={preview.isPaywallOpen}
        priceLabel={pro.priceLabel}
        isUpgrading={pro.isUpgrading}
        onUpgrade={() =>
          pro.startUpgrade().catch(() =>
            setNotice('Could not start checkout right now. Please try again.'),
          )}
        onClose={preview.closePaywall}
      />
    </main>
  );
}
