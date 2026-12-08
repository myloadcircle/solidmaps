'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Protocol, PMTiles } from 'pmtiles';
import type { GeoJSON } from 'geojson';
import { API_BASE } from '@/lib/api';
import { MotionInterpolator } from '@/lib/engine/live/motion';
import { dayNightState } from '@/lib/engine/environment/dayNight';
import { setupTerrain, applyHillshadeNightLighting } from '@/lib/engine/terrain/ukTerrainLayer';
import { applyAtmosphere, atmosphereState } from '@/lib/engine/environment/atmosphereController';
import { setupAnimatedWater, setWaterState } from '@/lib/engine/environment/animatedWaterLayer';
import { fetchWeather, CALM_WEATHER, type WeatherState } from '@/lib/engine/environment/weather';
import type { TwinLayer } from '@/lib/engine/tiles/TwinLayer';
import type { LiveTelemetryFrame, LiveTwinVehicle, ParkingZone, RouteResponse } from '@/shared/types';

const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

// MapLibre 6 derives its worker URL from `import.meta.url`, which the bundler bakes to a
// build-machine file path. The shipped bundle then asks for a worker at "" and reports "Worker
// failed to load", so the vector style never renders and every user silently drops to raster.
// Point it at the copy we ship in /public (see scripts/sync-maplibre-worker.mjs).
maplibregl.setWorkerUrl('/maplibre-gl-worker.js');

const PMTILES_URL = process.env.NEXT_PUBLIC_PMTILES_URL || '';
const MAP_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || '';
const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
// Id of the three.js 3D twin custom layer (see lib/engine/tiles/TwinLayer.ts).
const TWIN_LAYER_ID = 'solidmaps-twin';

if (PMTILES_URL) {
  protocol.add(new PMTiles(PMTILES_URL));
}

// First-launch fly-in: the map is built at the flat, zoomed-out intro pose, then eased
// into the pitched twin view once the map is actually revealed.
const TARGET_PITCH = 60;
const INTRO_PITCH = 0;
const INTRO_ZOOM_OUT = 1.6;
const BUILDING_BEARING_OFFSET = -18;
const FLY_IN_DURATION_MS = 2400;
// Open-Meteo current conditions hold steady over a session; a slow poll keeps the sky,
// water and canopy in step without hammering the free endpoint.
const WEATHER_POLL_MS = 10 * 60 * 1000;
// The water ripple scroll is capped at ~30fps: smooth to the eye, half the paint churn.
const WATER_FRAME_MS = 33;

/** UK bounds with a small margin — a granted GPS fix outside this falls back to the default view. */
const UK_BOUNDS = { minLat: 49.8, maxLat: 61.2, minLon: -8.7, maxLon: 2.1 };

function inUk(lat: number, lon: number): boolean {
  return lat >= UK_BOUNDS.minLat && lat <= UK_BOUNDS.maxLat && lon >= UK_BOUNDS.minLon && lon <= UK_BOUNDS.maxLon;
}

/** Rain rate (mm/h) → 0..1 surface chop for the animated water overlay. */
function chopFromRain(precipitationMm: number): number {
  if (!Number.isFinite(precipitationMm) || precipitationMm <= 0) return 0;
  return Math.min(1, precipitationMm / 4);
}

/**
 * Pick the fly-in target: the caller's default (central London) unless the browser has
 * *already* granted geolocation, in which case a UK fix wins. Never prompts — the locate
 * control stays the explicit opt-in.
 */
async function resolveFlyInCenter(fallback: [number, number]): Promise<[number, number]> {
  try {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions) return fallback;
    const status = await navigator.permissions.query({ name: 'geolocation' });
    if (status.state !== 'granted') return fallback;
    const position = await new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
        enableHighAccuracy: false,
        timeout: 2500,
        maximumAge: 300000,
      });
    });
    if (!position) return fallback;
    const { latitude, longitude } = position.coords;
    return inUk(latitude, longitude) ? [longitude, latitude] : fallback;
  } catch {
    return fallback;
  }
}

/**
 * The slice of a map engine the app actually drives. MapLibre's Map satisfies this as-is;
 * the WebGL-free Leaflet tier implements it, so ActiveNavigation can follow the vehicle
 * on either engine.
 */
export interface MapView {
  easeTo(options: {
    center: [number, number];
    zoom: number;
    bearing?: number;
    pitch?: number;
    duration?: number;
  }): void;
  getBearing(): number;
}

interface SolidMapProps {
  route?: RouteResponse | null;
  parkingZones?: ParkingZone[];
  /** Latest 3D Twin telemetry frame — the live edge, or a scrubbed playback frame. */
  liveFrame?: LiveTelemetryFrame | null;
  /** Instant the twin is showing (unix seconds), or null to follow the live edge. */
  liveAt?: number | null;
  initialCenter?: [number, number];
  initialZoom?: number;
  /**
   * True once the map is actually visible to the user — e.g. once onboarding is dismissed.
   * The intro fly-in waits for this so the flight is not hidden behind an overlay.
   */
  revealed?: boolean;
  onMapReady?: (map: MapView) => void;
}

function baseStyle(): string | maplibregl.StyleSpecification {
  if (MAP_STYLE) return MAP_STYLE;
  if (PMTILES_URL) {
    return {
      version: 8,
      sources: {
        'solidmaps-vector': {
          type: 'vector',
          url: `pmtiles://${PMTILES_URL}`,
          attribution: '© solidmaps.app & OpenStreetMap contributors',
        },
      },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#111827' } },
        {
          id: 'water',
          type: 'fill',
          source: 'solidmaps-vector',
          'source-layer': 'water',
          paint: { 'fill-color': '#1f2937' },
        },
        {
          id: 'roads',
          type: 'line',
          source: 'solidmaps-vector',
          'source-layer': 'transportation',
          paint: { 'line-color': '#3b82f6', 'line-width': 1.5 },
        },
        {
          id: 'buildings',
          type: 'fill-extrusion',
          source: 'solidmaps-vector',
          'source-layer': 'buildings',
          paint: {
            'fill-extrusion-color': '#4b5563',
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.9,
          },
        },
      ],
    } as maplibregl.StyleSpecification;
  }
  return DEFAULT_STYLE_URL;
}

function rasterStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [`${API_BASE}/tiles/{z}/{x}/{y}`],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  };
}

function webgl2Supported(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

function setupRouteLayers(map: maplibregl.Map): void {
  if (map.getSource('route')) return;
  map.addSource('route', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] } as GeoJSON,
  });
  map.addLayer({
    id: 'route-casing',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#0c4a6e', 'line-width': 9, 'line-opacity': 0.6 },
  });
  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#38bdf8', 'line-width': 5 },
  });
}
function add3DBuildings(map: maplibregl.Map): void {
  const style = map.getStyle();
  const layers = (style.layers ?? []) as maplibregl.LayerSpecification[];
  if (layers.length === 0 || layers.some((l) => l.id === 'buildings-3d')) return;
  const sources = style.sources as Record<string, maplibregl.SourceSpecification> | undefined;
  const vectorEntry = Object.entries(sources ?? {}).find(([, s]) => s?.type === 'vector');
  if (!vectorEntry) return;
  const [sourceId] = vectorEntry;
  const firstSymbol = layers.find((l) => l.type === 'symbol')?.id;
  const layer: maplibregl.LayerSpecification = {
    id: 'buildings-3d',
    type: 'fill-extrusion',
    source: sourceId,
    'source-layer': 'building',
    minzoom: 14,
    paint: {
      'fill-extrusion-color': '#9ca3af',
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.85,
    },
  };
  try {
    map.addLayer(layer, firstSymbol);
  } catch {
    // Style has no OpenMapTiles building layer — skip 3D extrusion.
  }
}

// Facade tints for the extruded buildings, keyed by layer id. The day colour keeps
// each layer's authored default; at night the city sinks into the same slate the UI
// uses, so the MapLibre buildings agree with the darkened three.js twin.
const BUILDING_FACADES: Record<string, { day: string; night: string }> = {
  buildings: { day: '#4b5563', night: '#1e293b' },
  'buildings-3d': { day: '#9ca3af', night: '#334155' },
};

/** Recolour the extruded-building layers for the current day/night signal. */
function applyBuildingsNightLighting(map: maplibregl.Map, isNight: boolean): void {
  for (const [id, facade] of Object.entries(BUILDING_FACADES)) {
    if (!map.getLayer(id)) continue;
    try {
      map.setPaintProperty(id, 'fill-extrusion-color', isNight ? facade.night : facade.day);
    } catch {
      // Layer was removed or the property is unsupported — leave it untouched.
    }
  }
}

/**
 * Adds the SolidMaps 3D twin custom layer (three.js `InstancedMesh` batches of
 * buildings/foliage/street furniture) above the vector basemap. Loaded lazily so the
 * three.js runtime only enters the bundle when a WebGL2 map actually starts.
 */
function attachTwinLayer(map: maplibregl.Map, onReady: (layer: TwinLayer) => void): void {
  if (map.getLayer(TWIN_LAYER_ID)) return;
  void import('@/lib/engine/tiles/TwinLayer')
    .then(({ TwinLayer }) => {
      if (map.getLayer(TWIN_LAYER_ID)) return;
      const layer = new TwinLayer(map, { minZoom: 13 });
      map.addLayer(layer);
      onReady(layer);
    })
    .catch((err: unknown) => {
      console.warn('3D twin layer unavailable:', err instanceof Error ? err.message : err);
    });
}

export const SolidMap: React.FC<SolidMapProps> = ({
  route = null,
  parkingZones = [],
  liveFrame = null,
  liveAt = null,
  initialCenter = [-0.1278, 51.5074],
  initialZoom = 11,
  revealed = true,
  onMapReady,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  // Live fleet markers, keyed by vehicle id so they can glide in place rather than be rebuilt.
  const liveMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  // The 3D twin layer, once its lazy chunk has loaded — draws the fleet as instanced meshes.
  const twinLayerRef = useRef<TwinLayer | null>(null);
  // WebGL-free tier. Only one engine is ever live at a time — which one is decided once, on mount.
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkersRef = useRef<L.Marker[]>([]);
  const leafletLiveMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  // Dead-reckons the 15s telemetry frames into a smooth 60fps fleet between fetches.
  const interpolatorRef = useRef(new MotionInterpolator());
  const loadedRef = useRef(false);
  const fallbackTriedRef = useRef(false);
  // One-shot guard so the intro fly-in only ever runs once per map instance.
  const flownInRef = useRef(false);
  const routeRef = useRef(route);
  const parkingRef = useRef(parkingZones);
  // Weather (rain + wind) driving the water, sky and canopy; refreshed on a slow poll.
  const weatherRef = useRef<WeatherState>(CALM_WEATHER);
  // Latest scrub instant, and the initial centre, read by frame loops without re-subscribing them.
  const liveAtRef = useRef<number | null>(liveAt);
  const initialCenterRef = useRef(initialCenter);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);
  // Set when the browser has no WebGL2: we drop to the Leaflet raster tier rather than show no map.
  const [webglFree, setWebglFree] = useState(false);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [mapKey, setMapKey] = useState(0);
  routeRef.current = route;
  parkingRef.current = parkingZones;
  liveAtRef.current = liveAt;

  // Hand the twin layer the fleet as instanced meshes; before it loads (or without WebGL2),
  // fall back to DOM markers so the fleet is always visible.
  const applyLiveFleet = useCallback((fleet: LiveTwinVehicle[]) => {
    const layer = twinLayerRef.current;
    if (layer) {
      layer.setLiveFleet(fleet);
      return;
    }
    const map = mapInstanceRef.current;
    if (map && map.loaded()) {
      syncLiveVehiclesGL(map, fleet, liveMarkersRef.current);
      return;
    }
    const leafletMap = leafletMapRef.current;
    if (leafletMap) syncLiveVehiclesLeaflet(leafletMap, fleet, leafletLiveMarkersRef.current);
  }, []);

  // Once the twin layer is live it owns the fleet, so drop any DOM markers it supersedes.
  const handleTwinLayerReady = useCallback((layer: TwinLayer) => {
    twinLayerRef.current = layer;
    // The twin may finish loading after the first forecast landed — hand it the wind now.
    layer.setWindKmh(weatherRef.current.windKmh);
    // …and the rain that feeds the river water's surface chop.
    layer.setRiverWeather(weatherRef.current.precipitationMm);
    liveMarkersRef.current.forEach((m) => m.remove());
    liveMarkersRef.current.clear();
  }, []);

  const retry = () => {
    fallbackTriedRef.current = false;
    setErrorState(null);
    setErrorDismissed(false);
    setMapLoaded(false);
    setMapKey((k) => k + 1);
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current || leafletMapRef.current) return;
    twinLayerRef.current = null;
    flownInRef.current = false;
    if (!webgl2Supported()) {
      // MapLibre cannot start without WebGL2, so render raster tiles with Leaflet, which
      // needs no GPU. Route, parking and turn-by-turn all keep working.
      const container = mapContainerRef.current;
      container.innerHTML = '';
      const leafletMap = new L.Map(container, {
        center: [initialCenter[1], initialCenter[0]],
        zoom: initialZoom,
        zoomControl: true,
      });
      // Match the MapLibre tier: no engine name in the chrome, just the data attribution.
      leafletMap.attributionControl.setPrefix(false);
      L.tileLayer(`${API_BASE}/tiles/{z}/{x}/{y}`, {
        tileSize: 256,
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors',
      }).addTo(leafletMap);
      leafletMapRef.current = leafletMap;
      loadedRef.current = true;
      setWebglFree(true);
      setMapLoaded(true);
      setErrorState(
        'Showing the lightweight map: this browser has no WebGL2, so the vector map is off. Routing, parking and turn-by-turn still work.',
      );
      drawRouteLeaflet(leafletMap, routeRef.current);
      drawParkingLeaflet(leafletMap, parkingRef.current, leafletMarkersRef.current);
      onMapReady?.(leafletView(leafletMap));
      return () => {
        leafletMarkersRef.current.forEach((m) => m.remove());
        leafletMarkersRef.current = [];
        leafletLiveMarkersRef.current.forEach((m) => m.remove());
        leafletLiveMarkersRef.current.clear();
        leafletMap.remove();
        leafletMapRef.current = null;
        loadedRef.current = false;
      };
    }
    mapContainerRef.current.innerHTML = '';
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: baseStyle(),
        center: initialCenter,
        // Open flat and zoomed out; the intro fly-in eases this into the pitched 3D twin
        // view once the map is revealed (see the flight effect below).
        zoom: initialZoom - INTRO_ZOOM_OUT,
        pitch: INTRO_PITCH,
        bearing: 0,
        attributionControl: { compact: true },
      });
    } catch (err) {
      setErrorState(
        `Map failed to initialize: ${err instanceof Error ? err.message : 'unknown error'}. Route planning still works below.`,
      );
      return;
    }
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true, maximumAge: 2000 },
        trackUserLocation: true,
      }),
      'top-right',
    );
    map.on('style.load', () => {
      try {
        map.setProjection({ type: 'globe' });
      } catch {
        // Projection control unavailable in this engine build — stay on mercator.
      }
      add3DBuildings(map);
      setupRouteLayers(map);
      setupTerrain(map);
      setupAnimatedWater(map);
      attachTwinLayer(map, handleTwinLayerReady);
      drawRoute(map, routeRef.current);
      drawParking(map, parkingRef.current, markersRef.current);
    });
    map.on('load', () => {
      loadedRef.current = true;
      setMapLoaded(true);
      setErrorState(null);
      map.resize();
      setupRouteLayers(map);
      setupTerrain(map);
      setupAnimatedWater(map);
      attachTwinLayer(map, handleTwinLayerReady);
      drawRoute(map, routeRef.current);
      drawParking(map, parkingRef.current, markersRef.current);
    });
    map.on('error', (e) => {
      const detail = e.error instanceof Error ? e.error.message : String(e.error ?? e);
      console.warn('MapLibre error:', detail);
      if (loadedRef.current) return;
      if (!fallbackTriedRef.current) {
        // Vector tiles unreachable — retry once on the raster fallback before giving up.
        fallbackTriedRef.current = true;
        setErrorState('Map tiles are slow or blocked — switching to the fallback map…');
        try {
          map.setStyle(rasterStyle());
          map.once('idle', () => {
            if (!mapInstanceRef.current) return;
            loadedRef.current = true;
            setMapLoaded(true);
            setErrorState(null);
          });
          // Safety net: if tiles genuinely never arrive, say so honestly.
          // Check the engine, not a flag — tiles can render while 'load'/'idle'
          // events race us (a rendered map must never be called unreachable).
          window.setTimeout(() => {
            const m = mapInstanceRef.current;
            if (!m || loadedRef.current) return;
            let tilesReady = false;
            try {
              tilesReady = m.areTilesLoaded();
            } catch {
              tilesReady = false;
            }
            if (tilesReady) {
              loadedRef.current = true;
              setMapLoaded(true);
              setErrorState(null);
              return;
            }
            setErrorState('Maps are unreachable right now (offline or blocked network). Route planning and directions still work — tap Retry when you are back online.');
          }, 8000);
        } catch {
          setErrorState(`Map failed to render: ${detail}`);
        }
        return;
      }
      setErrorState(`Map failed to render: ${detail}. Tap Retry — routing still works below.`);
    });
    mapInstanceRef.current = map;
    onMapReady?.(map);
    if (process.env.NODE_ENV !== 'production') {
      (window as unknown as { __solidmapsMap?: maplibregl.Map }).__solidmapsMap = map;
    }
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      liveMarkersRef.current.forEach((m) => m.remove());
      liveMarkersRef.current.clear();
      map.remove();
      mapInstanceRef.current = null;
      loadedRef.current = false;
    };
    // Retry remounts via mapKey; center/zoom are initial-only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapKey]);

  // Intro fly-in: once the map is revealed (onboarding dismissed — or immediately for returning
  // users) ease from the flat intro pose into the pitched 3D twin view. One-shot, WebGL only —
  // the Leaflet tier has no pitch to fly into, and a remount re-arms it.
  useEffect(() => {
    if (!revealed || !mapLoaded) return;
    const map = mapInstanceRef.current;
    if (!map || flownInRef.current) return;
    flownInRef.current = true;
    void resolveFlyInCenter(initialCenter).then((center) => {
      if (mapInstanceRef.current !== map) return;
      map.easeTo({
        center,
        zoom: initialZoom,
        pitch: TARGET_PITCH,
        bearing: BUILDING_BEARING_OFFSET,
        duration: FLY_IN_DURATION_MS,
      });
    });
    // initialCenter/initialZoom are initial-only; the flight must not re-run when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, mapLoaded]);

  useEffect(() => {
    const leafletMap = leafletMapRef.current;
    if (leafletMap) {
      drawRouteLeaflet(leafletMap, route);
      return;
    }
    const map = mapInstanceRef.current;
    if (map && map.loaded()) drawRoute(map, route);
  }, [route]);

  useEffect(() => {
    const leafletMap = leafletMapRef.current;
    if (leafletMap) {
      drawParkingLeaflet(leafletMap, parkingZones, leafletMarkersRef.current);
      return;
    }
    const map = mapInstanceRef.current;
    if (map && map.loaded()) drawParking(map, parkingZones, markersRef.current);
  }, [parkingZones]);

  // Glide the live fleet at 60fps: adopt each new telemetry frame, then dead-reckon it forward
  // every animation frame. Sampling the clock (not the frame) is what turns a 15s tick into
  // continuous motion; when scrubbed, `liveAt` pins the fleet to the instant being shown.
  useEffect(() => {
    const interpolator = interpolatorRef.current;
    interpolator.setFrame(liveFrame);
    // Hand the twin the latest EA river gauges; it eases them and lifts the water surface.
    twinLayerRef.current?.setRiverGauges(liveFrame?.rivers ?? []);
    // Keep the twin's day/night lighting pinned to the same instant as the fleet
    // (live wall clock when not scrubbed, so the city darkens in real time).
    twinLayerRef.current?.setEnvironmentTime(liveAt != null ? liveAt * 1000 : null);
    if (!liveFrame) {
      applyLiveFleet([]);
      return;
    }
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      applyLiveFleet(interpolator.sampleAt(liveAt ?? Date.now() / 1000));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [liveFrame, liveAt, applyLiveFleet]);

  // Keep the sky/horizon, hillshade and extruded-building tint on the same day/night +
  // weather signal as the twin. Re-evaluated as each telemetry frame lands (live) and on
  // every scrub (playback); the weather poll re-runs it when the rain or wind changes.
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !loadedRef.current) return;
    const center = map.getCenter();
    const atMs = liveAt != null ? liveAt * 1000 : Date.now();
    const env = dayNightState(atMs, center.lat, center.lng);
    applyBuildingsNightLighting(map, env.isNight);
    applyHillshadeNightLighting(map, env.isNight);
    applyAtmosphere(map, atmosphereState(env, weatherRef.current.precipitationMm));
  }, [liveFrame, liveAt, mapLoaded]);

  // Weather: fetch Open-Meteo current conditions for the map centre, then refresh on a slow
  // poll. Wind feeds the canopy sway on the twin; rain feeds the sky mist and water chop.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const map = mapInstanceRef.current;
      const center = map
        ? map.getCenter()
        : { lat: initialCenterRef.current[1], lng: initialCenterRef.current[0] };
      const weather = await fetchWeather(center.lat, center.lng);
      if (cancelled || !weather) return;
      weatherRef.current = weather;
      twinLayerRef.current?.setWindKmh(weather.windKmh);
      twinLayerRef.current?.setRiverWeather(weather.precipitationMm);
      const live = mapInstanceRef.current;
      if (!live || !loadedRef.current) return;
      const atMs = liveAtRef.current != null ? liveAtRef.current * 1000 : Date.now();
      applyAtmosphere(live, atmosphereState(dayNightState(atMs, center.lat, center.lng), weather.precipitationMm));
    };
    void load();
    const timer = window.setInterval(load, WEATHER_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // `mapKey` re-arms the poll on retry; the centre is read live from the map instead.
  }, [mapKey]);

  // Animated water: scroll the ripple overlay over rivers, the Thames, estuaries and the sea
  // at ~30fps. Rain thickens the surface, night cools it, wind drifts it faster. The layer
  // no-ops where the style has no vector water (e.g. the raster fallback).
  useEffect(() => {
    if (!mapLoaded) return;
    const map = mapInstanceRef.current;
    if (!map) return;
    let raf = 0;
    let lastDraw = 0;
    const startedAt = performance.now();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      if (now - lastDraw < WATER_FRAME_MS) return;
      lastDraw = now;
      const center = map.getCenter();
      const atMs = liveAtRef.current != null ? liveAtRef.current * 1000 : Date.now();
      const env = dayNightState(atMs, center.lat, center.lng);
      const weather = weatherRef.current;
      setWaterState(
        map,
        { chop: chopFromRain(weather.precipitationMm), windKmh: weather.windKmh, isNight: env.isNight },
        (now - startedAt) / 1000,
      );
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mapLoaded, mapKey]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-gray-950">
      {/* One container for both tiers: MapLibre when WebGL2 is present, Leaflet when it is not. */}
      <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" aria-label="Map" />

      {!mapLoaded && !errorState && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-gray-900/80 font-mono text-sm text-white backdrop-blur-sm">
          <div className="flex items-center space-x-3">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            <span>Loading map…</span>
          </div>
        </div>
      )}

      {errorState && !errorDismissed && (
        <div
          role="alert"
          className="absolute left-1/2 top-16 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl border border-amber-500/50 bg-slate-900/95 p-3.5 text-xs text-amber-200 shadow-xl backdrop-blur"
        >
          <div className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-0.5 text-base leading-none">⚠️</span>
            <div className="flex-1">
              <p className="font-semibold text-amber-100">
                {webglFree ? 'Lightweight map mode' : 'Map issue'}
              </p>
              <p className="mt-1 leading-relaxed text-amber-200/90">{errorState}</p>
              <div className="mt-2.5 flex gap-2">
                {!webglFree && (
                  <button
                    onClick={retry}
                    className="rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/30"
                  >
                    Retry
                  </button>
                )}
                <button
                  onClick={() => setErrorDismissed(true)}
                  className="rounded-lg px-3 py-1.5 text-amber-200/70 hover:bg-amber-500/10"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              onClick={() => setErrorDismissed(true)}
              aria-label="Close"
              className="rounded p-1 text-amber-200/50 hover:text-amber-100"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="absolute bottom-4 left-4 z-10 hidden items-center space-x-2 rounded-md border border-gray-800 bg-gray-900/90 px-3 py-1.5 font-mono text-xs text-gray-400 shadow-lg md:flex">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
        <span>solidmap.app // edge-native</span>
      </div>
    </div>
  );
};

function drawRoute(map: maplibregl.Map, route: RouteResponse | null): void {
  const source = map.getSource('route') as maplibregl.GeoJSONSource | undefined;
  if (!source) return;
  const features: GeoJSON.Feature[] = [];
  const coordinates = route?.geometry?.coordinates ?? [];
  if (coordinates.length > 0) {
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates },
    });
    const lons = coordinates.map((c) => c[0]);
    const lats = coordinates.map((c) => c[1]);
    map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: 80, maxZoom: 15 },
    );
  }
  source.setData({ type: 'FeatureCollection', features } as GeoJSON);
}

function drawParking(map: maplibregl.Map, zones: ParkingZone[], markers: maplibregl.Marker[]): void {
  markers.forEach((m) => m.remove());
  markers.length = 0;
  for (const z of zones) {
    const el = document.createElement('div');
    el.className = 'rounded border border-white bg-blue-600 px-1.5 py-0.5 text-xs font-bold text-white shadow';
    el.textContent = 'P';
    markers.push(
      new maplibregl.Marker(el)
        .setLngLat([z.lon, z.lat])
        .setPopup(new maplibregl.Popup({ offset: 24 }).setText(z.name))
        .addTo(map),
    );
  }
}

/** Small colour-coded dot for a live telemetry vehicle; `kind` picks the colour. */
function vehicleElement(v: LiveTwinVehicle): HTMLDivElement {
  const el = document.createElement('div');
  const colour = v.kind === 'road' ? 'bg-sky-400' : v.kind === 'transit' ? 'bg-amber-400' : 'bg-teal-400';
  el.className = `h-2.5 w-2.5 rounded-full border border-white/70 shadow ${colour}`;
  return el;
}

/**
 * Reconcile live-vehicle markers to a sampled fleet on the MapLibre tier. Markers are keyed by
 * vehicle id and moved in place, so the fleet glides at 60fps instead of being rebuilt per frame.
 */
function syncLiveVehiclesGL(
  map: maplibregl.Map,
  vehicles: LiveTwinVehicle[],
  markers: Map<string, maplibregl.Marker>,
): void {
  if (vehicles.length === 0 && markers.size === 0) return;
  const seen = new Set<string>();
  for (const v of vehicles) {
    seen.add(v.id);
    const existing = markers.get(v.id);
    if (existing) {
      existing.setLngLat([v.lon, v.lat]);
      continue;
    }
    markers.set(
      v.id,
      new maplibregl.Marker(vehicleElement(v))
        .setLngLat([v.lon, v.lat])
        .setPopup(new maplibregl.Popup({ offset: 16 }).setText(v.label))
        .addTo(map),
    );
  }
  for (const [id, marker] of markers) {
    if (!seen.has(id)) {
      marker.remove();
      markers.delete(id);
    }
  }
}

/** Adapts Leaflet's camera to the MapView contract ActiveNavigation drives. Leaflet has no
 *  bearing or pitch, so those are accepted and ignored rather than throwing mid-navigation. */
function leafletView(map: L.Map): MapView {
  return {
    easeTo: ({ center, zoom, duration }) => {
      map.flyTo([center[1], center[0]], zoom, { duration: (duration ?? 800) / 1000 });
    },
    getBearing: () => 0,
  };
}

const leafletRouteLayers = new WeakMap<L.Map, L.LayerGroup>();

function drawRouteLeaflet(map: L.Map, route: RouteResponse | null): void {
  leafletRouteLayers.get(map)?.remove();
  leafletRouteLayers.delete(map);
  const coordinates = route?.geometry?.coordinates ?? [];
  if (coordinates.length === 0) return;
  // GeoJSON is [lon, lat]; Leaflet wants [lat, lng].
  const latlngs = coordinates.map((c) => [c[1], c[0]] as [number, number]);
  const group = L.layerGroup([
    L.polyline(latlngs, { color: '#0c4a6e', weight: 9, opacity: 0.6, lineJoin: 'round', lineCap: 'round' }),
    L.polyline(latlngs, { color: '#38bdf8', weight: 5, lineJoin: 'round', lineCap: 'round' }),
  ]).addTo(map);
  leafletRouteLayers.set(map, group);
  map.fitBounds(L.latLngBounds(latlngs), { padding: [80, 80], maxZoom: 15 });
}

function drawParkingLeaflet(map: L.Map, zones: ParkingZone[], markers: L.Marker[]): void {
  markers.forEach((m) => m.remove());
  markers.length = 0;
  for (const z of zones) {
    const el = document.createElement('div');
    el.className = 'rounded border border-white bg-blue-600 px-1.5 py-0.5 text-xs font-bold text-white shadow';
    el.textContent = 'P';
    markers.push(
      L.marker([z.lat, z.lon], { icon: L.divIcon({ html: el, className: '', iconSize: [22, 18] }) })
        .bindPopup(z.name)
        .addTo(map),
    );
  }
}

/** The Leaflet tier's twins of `syncLiveVehiclesGL`: same id-keyed, move-in-place behaviour. */
function syncLiveVehiclesLeaflet(
  map: L.Map,
  vehicles: LiveTwinVehicle[],
  markers: Map<string, L.Marker>,
): void {
  if (vehicles.length === 0 && markers.size === 0) return;
  const seen = new Set<string>();
  for (const v of vehicles) {
    seen.add(v.id);
    const existing = markers.get(v.id);
    if (existing) {
      existing.setLatLng([v.lat, v.lon]);
      continue;
    }
    markers.set(
      v.id,
      L.marker([v.lat, v.lon], { icon: L.divIcon({ html: vehicleElement(v), className: '', iconSize: [10, 10] }) })
        .bindPopup(v.label)
        .addTo(map),
    );
  }
  for (const [id, marker] of markers) {
    if (!seen.has(id)) {
      map.removeLayer(marker);
      markers.delete(id);
    }
  }
}
