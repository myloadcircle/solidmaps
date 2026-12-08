/**
 * `dayNight` — a dependency-free solar ephemeris that turns a plain timeline
 * instant into the single lighting signal the twin renders from.
 *
 * Everything the living twin shows at night (dimmed sun/moon, cooler ambient,
 * street-lamp glow, future weather tinting) keys off the `DayNightState` this
 * module returns, so there is exactly one notion of "is it dark?" in the app.
 * The solar position uses the low-precision NOAA algorithm — accurate to a few
 * arc-minutes over the UK, and cheap enough to evaluate every animation frame.
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Sun elevation (deg) at or above which it is fully daylight. */
const TWILIGHT_DAY_DEG = 6;
/** Sun elevation (deg) at or below which it is fully night. */
const TWILIGHT_NIGHT_DEG = -6;
/** Sun elevation (deg) below which the sun's colour reaches its warmest. */
const HORIZON_WARM_DEG = 12;

/** Full-daylight rig — matches the fixed lights the layer used before Phase 4. */
const DAY = { sunIntensity: 2.1, ambientIntensity: 0.9, ambientColor: 0xffffff } as const;
/** Deep-night rig — a dim, cool wash so the city reads but stays dark. */
const NIGHT = { sunIntensity: 0.35, ambientIntensity: 0.35, ambientColor: 0x9bb5d6 } as const;
/** Warm low-sun tint near the horizon. */
const HORIZON_SUN_COLOR = 0xffb066;
/** Overhead-noon sun colour. */
const NOON_SUN_COLOR = 0xffffff;
/** Cool moonlight the sun's colour settles to in deep night. */
const MOON_SUN_COLOR = 0xaecbff;

export interface SunDirection {
  /** Unit vector component pointing east (twin-space +x). */
  east: number;
  /** Unit vector component pointing up (twin-space +y). */
  up: number;
  /** Unit vector component pointing south (twin-space +z). */
  south: number;
}

export interface DayNightState {
  /** True once the sun is below the horizon — the binary flag UI consumes. */
  isNight: boolean;
  /** 0 in full day, 1 in full night, smooth through the twilight band. */
  nightFactor: number;
  /** Sun elevation above the horizon, degrees (negative ⇒ below). */
  sunElevationDeg: number;
  /** Sun azimuth, degrees clockwise from north. */
  sunAzimuthDeg: number;
  /** Unit direction from the scene toward the sun, in the twin's metre space. */
  sunDirection: SunDirection;
  sunIntensity: number;
  /** Sun (directional light) colour as a 0xRRGGBB integer. */
  sunColor: number;
  ambientIntensity: number;
  /** Ambient fill colour as a 0xRRGGBB integer. */
  ambientColor: number;
}

export interface SolarPosition {
  elevationDeg: number;
  azimuthDeg: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Day of the year, 1-based, in UTC. */
function dayOfYear(date: Date): number {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((date.getTime() - startOfYear) / 86_400_000);
}

/**
 * Low-precision sun position for a UTC instant and observer position.
 * Valid everywhere; a few arc-minutes of error over the UK is well within what
 * the eye — or a streetlight — can tell.
 */
export function solarPosition(atMs: number, lat: number, lon: number): SolarPosition {
  const date = new Date(atMs);
  const doy = dayOfYear(date);
  const hour =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  // Fractional year (radians).
  const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (hour - 12) / 24);

  // Equation of time (minutes).
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination (radians).
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  // UTC has timezone offset 0, so time_offset reduces to eqtime + 4·longitude.
  const timeOffset = eqTime + 4 * lon;
  const trueSolarTime = hour * 60 + timeOffset;
  const hourAngle = (trueSolarTime / 4 - 180) * DEG2RAD;

  const latRad = lat * DEG2RAD;
  const cosZenith =
    Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngle);
  const zenith = Math.acos(Math.max(-1, Math.min(1, cosZenith)));
  const elevationDeg = 90 - zenith * RAD2DEG;

  // Azimuth, clockwise from north.
  const sinZenith = Math.sin(zenith);
  let azimuthDeg: number;
  if (Math.abs(sinZenith) < 1e-6) {
    azimuthDeg = 180;
  } else {
    const cosAz =
      (Math.sin(latRad) * Math.cos(zenith) - Math.sin(decl)) / (Math.cos(latRad) * sinZenith);
    const az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    azimuthDeg = (hourAngle > 0 ? 2 * Math.PI - az : az) * RAD2DEG;
  }

  return { elevationDeg, azimuthDeg };
}

/** The lighting signal for a timeline instant at an observer position. */
export function dayNightState(atMs: number, lat: number, lon: number): DayNightState {
  const { elevationDeg, azimuthDeg } = solarPosition(atMs, lat, lon);

  const nightFactor = clamp01(
    (TWILIGHT_DAY_DEG - elevationDeg) / (TWILIGHT_DAY_DEG - TWILIGHT_NIGHT_DEG),
  );
  const horizonWarmth = clamp01((HORIZON_WARM_DEG - elevationDeg) / HORIZON_WARM_DEG);

  // Warm toward the horizon through dusk, then cool to moonlight once dark.
  const twilightSun = mixHex(NOON_SUN_COLOR, HORIZON_SUN_COLOR, horizonWarmth);
  const sunColor = mixHex(twilightSun, MOON_SUN_COLOR, nightFactor);

  const elRad = elevationDeg * DEG2RAD;
  const azRad = azimuthDeg * DEG2RAD;
  const cosEl = Math.cos(elRad);
  const east = Math.sin(azRad) * cosEl;
  const up = Math.sin(elRad);
  const south = -Math.cos(azRad) * cosEl;

  return {
    isNight: nightFactor >= 0.5,
    nightFactor,
    sunElevationDeg: elevationDeg,
    sunAzimuthDeg: azimuthDeg,
    sunDirection: { east, up, south },
    sunIntensity: DAY.sunIntensity + (NIGHT.sunIntensity - DAY.sunIntensity) * nightFactor,
    sunColor,
    ambientIntensity:
      DAY.ambientIntensity + (NIGHT.ambientIntensity - DAY.ambientIntensity) * nightFactor,
    ambientColor: mixHex(DAY.ambientColor, NIGHT.ambientColor, nightFactor),
  };
}
