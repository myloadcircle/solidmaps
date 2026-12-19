'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MapView } from '@/components/SolidMap';
import RoutePlanner from '@/components/RoutePlanner';
import HomePricing from '@/components/HomePricing';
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
import { LiveTwinUpgradePill, TimeTravelNudge } from '@/components/LiveTwinPanel';
import { PlaybackTimelineScrubber } from '@/components/PlaybackTimelineScrubber';
import type { LatLon, Mode, ParkingZone, RouteResponse } from '@/shared/types';
import { isPaidTier, tierLabel } from '@/shared/plans';

const SolidMap = dynamic(() => import('@/components/SolidMap').then((m) => m.SolidMap), { ssr: false });

/** "Try Time-Travel" hint window inside the preview, in seconds elapsed. */
const NUDGE_FROM_SEC = 8;
const NUDGE_UNTIL_SEC = 20;

/** Remembers, for the session, that this page is the installed app (see isInstalledApp). */
const INSTALLED_APP_KEY = 'solidmaps:installed-app';

/**
 * True when the page is running as the installed app — an Android TWA or an installed
 * PWA — rather than a browser tab. The website keeps the sign-in form: it is how web
 * users reach Pro (Stripe checkout). The Android build reaches Pro through Play Billing
 * instead, so the sign-in chrome is hidden there. `?app=1` / `?web=1` force either mode.
 */
function isInstalledApp(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get('web') === '1') return false;
  if (params.get('app') === '1') return true;
  try {
    if (sessionStorage.getItem(INSTALLED_APP_KEY) === '1') return true;
  } catch {
    /* storage may be unavailable; fall through to live detection */
  }
  const standalone =
    // A TWA sets the referrer to its own package on the first navigation only.
    document.referrer.startsWith('android-app://') ||
    ['standalone', 'fullscreen', 'minimal-ui'].some(
      (mode) => window.matchMedia?.(`(display-mode: ${mode})`).matches,
    ) ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) {
    try {
      sessionStorage.setItem(INSTALLED_APP_KEY, '1');
    } catch {
      /* ignore */
    }
  }
  return standalone;
}

export default function Home() {
  const { user, login, logout, loading, refresh } = useAuth();
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [navigating, setNavigating] = useState(false);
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
  // Set after mount: the server-rendered markup is always the web variant (see isInstalledApp).
  const [installedApp, setInstalledApp] = useState(false);
  const [showMore, setShowMore] = useState(false);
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
      if (isPaidTier(next?.subscription_tier)) setProToast(true);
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

  // Decide whether we are the installed app. Runs after mount so the web markup hydrates first.
  useEffect(() => {
    setInstalledApp(isInstalledApp());
  }, []);

  // The More panel pushes a history entry on open, so the Android back button closes it.
  useEffect(() => {
    const onPop = () => setShowMore(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openMore = useCallback(() => {
    setShowMore(true);
    window.history.pushState({ solidmapsMore: true }, '');
  }, []);

  const closeMore = useCallback(() => {
    setShowMore(false);
    if ((window.history.state as { solidmapsMore?: boolean } | null)?.solidmapsMore) {
      window.history.back();
    }
  }, []);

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

  // Driver mode is only live while a route is on screen.
  useEffect(() => {
    if (!route) setNavigating(false);
  }, [route]);

  return (
    <>
      {/* Full-viewport map: keeps the primary viewport map-first and every map
          control unobstructed. The compact pricing section below is reached by
          scrolling, never overlaid on the map. */}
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
        <div className={installedApp ? 'hidden' : 'hide-in-app flex items-center gap-2'}>
          {loading ? null : user ? (
            <>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${
                  isPaidTier(user.subscription_tier) ? 'bg-amber-400 text-slate-900' : 'bg-slate-700'
                }`}
              >
                {tierLabel(user.subscription_tier)}
              </span>
              {isPaidTier(user.subscription_tier) && (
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
        {!pro.isPro && (
          <LiveTwinUpgradePill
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
          onNavigatingChange={setNavigating}
        />
      )}

      {showVehicles && isPaidTier(user?.subscription_tier) && (
        <VehicleProfileManager onClose={() => setShowVehicles(false)} />
      )}

      <RoutePlanner
        onRoute={setRoute}
        parkingZones={parkingZones}
        onParkingZones={setParkingZones}
        onPlanned={handlePlanned}
        onBridgeCheck={setBridgeCheck}
        hidden={navigating}
      />
      <button
        onClick={openMore}
        aria-label="More"
        aria-haspopup="dialog"
        className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5 rounded-full border border-gray-800 bg-gray-900/90 px-3 py-2 font-mono text-xs text-gray-300 shadow-lg transition-colors hover:text-slate-100"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
        More
      </button>

      {showMore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More"
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur"
        >
          <header className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
            <button
              onClick={closeMore}
              aria-label="Back"
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-500"
            >
              ←
            </button>
            <h2 className="text-base font-semibold text-slate-100">More</h2>
          </header>
          <nav className="flex-1 overflow-y-auto p-4">
            <ul className="mx-auto max-w-md space-y-2">
              <li>
                {/* Opens in the same tab: inside the Android app this keeps the system back
                    button, and on web it is the canonical /pricing landing route. */}
                <a
                  href="/pricing"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">Pricing</span>
                    <span className="block text-xs text-slate-400">Driver, fleet and developer API plans</span>
                  </span>
                  <span className="text-slate-500" aria-hidden="true">›</span>
                </a>
              </li>
              <li>
                <button
                  onClick={() => {
                    setShowRollout(true);
                    closeMore();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">What’s new</span>
                    <span className="block text-xs text-slate-400">Satnav rollout and the latest updates</span>
                  </span>
                  <span className="text-slate-500" aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <a
                  href="/privacy.html"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">Privacy</span>
                    <span className="block text-xs text-slate-400">What we store, and how to delete it</span>
                  </span>
                  <span className="text-slate-500" aria-hidden="true">›</span>
                </a>
              </li>
              <li>
                <a
                  href="/terms.html"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">Terms</span>
                    <span className="block text-xs text-slate-400">Terms of service</span>
                  </span>
                  <span className="text-slate-500" aria-hidden="true">›</span>
                </a>
              </li>
              <li>
                {/* Opens in the same tab: inside the Android app this shows a Custom Tab with
                    the system back button, so the user is never stranded in another browser. */}
                <a
                  href="https://play.google.com/store/apps/dev?id=7766316863251645763"
                  rel="noopener"
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">More apps</span>
                    <span className="block text-xs text-slate-400">Other apps by Loadcircle on Google Play</span>
                  </span>
                  <span className="text-slate-500" aria-hidden="true">›</span>
                </a>
              </li>
            </ul>
          </nav>
        </div>
      )}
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

      <HomePricing />
    </>
  );
}
