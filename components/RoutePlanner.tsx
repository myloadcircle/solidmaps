'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { onDeviceRoutingEnabled, routeOnDevice } from '@/lib/routewasm';
import { checkTruckRoute, type BridgeCheck } from '@/lib/bridges';
import { decodePlusCode, encodePlusCode, isPlusCode } from '@/lib/pluscode';
import type { LatLon, Mode, ParkingZone, RouteRequest, RouteResponse, VehicleProfile } from '@/shared/types';
import { isPaidTier } from '@/shared/plans';
import LocationInput from './LocationInput';
import UpsellModal from './UpsellModal';

const MODES: { id: Mode; label: string }[] = [
  { id: 'walk', label: 'Walk' },
  { id: 'transit', label: 'Train' },
  { id: 'car', label: 'Car' },
  { id: 'truck', label: 'Truck' },
];

const COORD_RE = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

/** Origin value meaning "the device's current fix" — the Google Maps / Waze default. */
const LOCATION_SENTINEL = 'Your location';

/** One-shot device location. Rejects with friendly copy when the browser cannot provide it. */
function getDeviceLocation(): Promise<LatLon> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('This browser does not expose your location — type a start instead.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => reject(new Error('Could not get your location — type a start instead.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  });
}

interface RoutePlannerProps {
  onRoute: (route: RouteResponse) => void;
  parkingZones: ParkingZone[];
  onParkingZones: (zones: ParkingZone[]) => void;
  onPlanned?: (plan: { origin: LatLon; destination: LatLon; mode: Mode; vehicle_id?: string }) => void;
  onBridgeCheck?: (check: BridgeCheck | null) => void;
  /** Hide the whole sheet while guidance is live (Waze driver mode). */
  hidden?: boolean;
}

export default function RoutePlanner({ onRoute, parkingZones, onParkingZones, onPlanned, onBridgeCheck, hidden }: RoutePlannerProps) {
  const { user } = useAuth();
  const isPro = isPaidTier(user?.subscription_tier);
  const [originText, setOriginText] = useState('');
  const [destinationText, setDestinationText] = useState('');
  const [mode, setMode] = useState<Mode>('car');
  const [proParking, setProParking] = useState(false);
  const [vehicleId, setVehicleId] = useState('');
  const [profiles, setProfiles] = useState<VehicleProfile[]>([]);
  const [resolved, setResolved] = useState<{ origin: LatLon | null; destination: LatLon | null }>({
    origin: null,
    destination: null,
  });
  const [destinationCode, setDestinationCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upsell, setUpsell] = useState<string | null>(null);
  // The planner collapses to a single "Where to?" bar (Waze-style) so the map keeps the screen.
  const [open, setOpen] = useState(false);
  // Cached device fix behind the "Your location" origin, so we prompt at most once.
  const [myLocation, setMyLocation] = useState<LatLon | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!isPro) return;
    api
      .vehicleProfiles()
      .then(setProfiles)
      .catch(() => setProfiles([]));
  }, [isPro]);

  const resolve = useCallback(async (text: string, reference: LatLon | null): Promise<LatLon> => {
    const trimmed = text.trim();
    const m = COORD_RE.exec(trimmed);
    if (m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };
    const [codePart, ...localityParts] = trimmed.split(/\s+/);
    if (isPlusCode(codePart)) {
      const direct = decodePlusCode(codePart, reference);
      if (direct) return direct;
      if (localityParts.length > 0) {
        const results = await api.geocode(localityParts.join(' '));
        if (results.length > 0) {
          const localRef = { lat: results[0].lat, lon: results[0].lon };
          const decoded = decodePlusCode(codePart, localRef);
          if (decoded) return decoded;
        }
      }
      throw new Error(
        `Could not decode plus code "${codePart}" — add the nearby city, e.g. "${codePart} London", or use a full code.`,
      );
    }
    const results = await api.geocode(trimmed);
    if (!results.length) throw new Error(`Could not find a location for "${trimmed}"`);
    return { lat: results[0].lat, lon: results[0].lon };
  }, []);

  // Explicit opt-in only — the field never prompts on its own (in-context permission, Google lesson).
  const useMyLocation = useCallback(async () => {
    setError(null);
    setLocating(true);
    try {
      const loc = await getDeviceLocation();
      setMyLocation(loc);
      setOriginText(LOCATION_SENTINEL);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get your location.');
    } finally {
      setLocating(false);
    }
  }, []);

  // Prefer on-device WebAssembly routing when the build enables it, and silently fall back to the
  // Worker engine if it cannot serve the request (no tiles for the area, route beyond the local
  // span guard, OPFS unavailable) — a navigation app must never dead-end on an engine choice.
  const planRoute = useCallback(
    async (request: RouteRequest, profile: VehicleProfile | null): Promise<RouteResponse> => {
      if (onDeviceRoutingEnabled()) {
        try {
          return await routeOnDevice(request, profile);
        } catch {
          // fall through to the server engine
        }
      }
      return api.planRoute(request);
    },
    [],
  );

  const plan = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      if (!originText.trim() || !destinationText.trim()) {
        setError('Enter a start and destination.');
        return;
      }
      if ((mode === 'truck' || proParking) && !isPro) {
        setUpsell(
          mode === 'truck'
            ? 'Pro Truck Routing adds bridge-height and weight-limit aware routes for HGV and van drivers.'
            : 'Pro Parking shows parking-zone compliance rules at your destination so you never get ticketed.',
        );
        return;
      }
      setLoading(true);
      try {
        let origin: LatLon;
        if (originText.trim().toLowerCase() === LOCATION_SENTINEL.toLowerCase()) {
          origin = myLocation ?? (await getDeviceLocation());
          setMyLocation(origin);
        } else {
          origin = await resolve(originText, resolved.destination);
        }
        const destination = await resolve(destinationText, resolved.origin);
        const vehicle_id = isPro && vehicleId ? vehicleId : undefined;
        const activeProfile =
          isPro && (mode === 'truck' || mode === 'car')
            ? profiles.find((p) => p.id === (vehicleId || profiles[0]?.id)) ?? profiles[0] ?? null
            : null;
        const route = await planRoute({ origin, destination, mode, vehicle_id }, activeProfile);
        setResolved({ origin, destination });
        setDestinationCode(encodePlusCode(destination.lat, destination.lon));
        onPlanned?.({ origin, destination, mode, vehicle_id });
        onBridgeCheck?.(null);
        onParkingZones([]);
        onRoute(route);
        setOpen(false);
        if (proParking) {
          const parking = await api.parking(destination.lat, destination.lon);
          onParkingZones(parking.zones);
        }
        // Real truck-restriction check (TruckRoute pipeline): OSRM can't see
        // bridge heights, so scan OSM maxheight/maxweight along the geometry.
        if (mode === 'truck' && route.geometry && isPro) {
          const profile = activeProfile;
          if (profile && (profile.max_height_meters || profile.gross_weight_kg)) {
            onBridgeCheck?.({ status: 'ok', findings: [], checkedAt: 0 }); // clears old; UI shows "checking"
            void checkTruckRoute(route.geometry.coordinates, {
              heightM: profile.max_height_meters,
              weightKg: profile.gross_weight_kg,
            }).then(onBridgeCheck);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Route planning failed');
      } finally {
        setLoading(false);
      }
    },
    [originText, destinationText, mode, proParking, isPro, vehicleId, resolve, resolved, myLocation, onRoute, onParkingZones, onPlanned, onBridgeCheck, profiles, planRoute],
  );

  return (
    <>
      {!hidden && (
        <div className="absolute inset-x-3 bottom-14 z-20 rounded-2xl border border-slate-700 bg-slate-900/95 p-3 shadow-xl backdrop-blur">
        {open ? (
          <form onSubmit={plan} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Plan a route
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Collapse route planner"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-200"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="m18 15-6-6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <LocationInput
              value={originText}
              onChange={setOriginText}
              placeholder="Start — address, plus code, or lat,lon"
              onUseLocation={useMyLocation}
              locating={locating}
            />
            <LocationInput
              value={destinationText}
              onChange={setDestinationText}
              placeholder="Destination — address, plus code, or lat,lon"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
                    mode === m.id ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={proParking}
                  onChange={(e) => setProParking(e.target.checked)}
                />
                Pro Parking
              </label>
            </div>
            {isPro && (mode === 'truck' || mode === 'car') && profiles.length > 0 && (
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="">Default vehicle</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.vehicle_type.toUpperCase()} — {p.max_height_meters ? `${p.max_height_meters}m` : '—'} —{' '}
                    {p.emissions_class ?? 'no class'}
                  </option>
                ))}
              </select>
            )}
            {error && <p className="text-sm text-rose-400">{error}</p>}
            {!originText && !destinationText && !loading && (
              <p className="text-center text-xs text-slate-500">
                Try <span className="text-slate-300">“Camden Market”</span>, a plus code, or paste lat,lon
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-sky-600 py-2.5 font-bold shadow-lg shadow-sky-600/25 transition-transform active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? 'Planning…' : 'Go'}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full items-center gap-2 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4 text-sky-400"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="flex-1 truncate text-sm text-slate-300">
              {destinationText.trim() || 'Where to?'}
            </span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4 text-slate-400"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {destinationCode && (
          <p className="mt-2 text-center text-xs text-slate-400">
            Destination plus code: <span className="font-semibold text-slate-300">{destinationCode}</span>
          </p>
        )}
        {parkingZones.length > 0 && (
          <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto">
            {parkingZones.map((z) => (
              <div key={z.id} className="rounded-xl bg-slate-800 px-3 py-2 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{z.name}</span>
                  <span>{z.distance_m} m</span>
                </div>
                <div className="text-slate-400">
                  {z.restrictions.join(' · ')}
                  {z.max_stay_minutes ? ` · Max ${z.max_stay_minutes} min` : ''}
                  {z.paid && z.rate_per_hour != null ? ` · £${z.rate_per_hour}/h` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
        </div>
      )}
      <UpsellModal feature={upsell} onClose={() => setUpsell(null)} />
    </>
  );
}
