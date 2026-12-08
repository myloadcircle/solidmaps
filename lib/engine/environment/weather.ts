/**
 * `weather` — the current British weather the twin's sky, water and foliage react to.
 *
 * Open-Meteo is keyless, CORS-enabled and free for this use, so the client fetches it
 * directly rather than round-tripping through the Worker (which would only add a hop
 * and a cache entry for data that is already edge-cached upstream). The two numbers
 * the twin actually needs are the rain rate (chop, mist) and the wind speed (canopy
 * sway); both arrive in one call alongside the WMO weather code for future use.
 */

/** Open-Meteo current-conditions endpoint. */
const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
/** Give up on a slow upstream rather than block the frame loop. */
const FETCH_TIMEOUT_MS = 6000;

/** The weather the twin renders from. */
export interface WeatherState {
  /** Rain rate, mm/h at the current instant. 0 when dry. */
  precipitationMm: number;
  /** Wind speed at 10 m, km/h. */
  windKmh: number;
  /** WMO weather code (0 = clear, ≥ 51 = drizzle/rain, ≥ 71 = snow). */
  weatherCode: number;
}

/** A rain-free, still-air default — the map's look before the first forecast lands. */
export const CALM_WEATHER: WeatherState = { precipitationMm: 0, windKmh: 0, weatherCode: 0 };

interface OpenMeteoResponse {
  current?: {
    precipitation?: number;
    wind_speed_10m?: number;
    weather_code?: number;
  };
}

/** True when the WMO code denotes drizzle, rain, showers or a thunderstorm. */
export function isPrecipitating(code: number): boolean {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
}

/**
 * Fetch the current weather for a coordinate. Returns `null` on any failure — offline,
 * blocked, or a malformed body — so callers fall back to `CALM_WEATHER` rather than
 * surfacing an error for a purely decorative signal.
 */
export async function fetchWeather(lat: number, lon: number): Promise<WeatherState | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url =
      `${WEATHER_ENDPOINT}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
      `&current=precipitation,wind_speed_10m,weather_code&wind_speed_unit=kmh`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as OpenMeteoResponse;
    const current = body.current;
    if (!current) return null;
    const precipitationMm = Number(current.precipitation);
    const windKmh = Number(current.wind_speed_10m);
    const weatherCode = Number(current.weather_code);
    return {
      precipitationMm: Number.isFinite(precipitationMm) ? Math.max(0, precipitationMm) : 0,
      windKmh: Number.isFinite(windKmh) ? Math.max(0, windKmh) : 0,
      weatherCode: Number.isFinite(weatherCode) ? weatherCode : 0,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
