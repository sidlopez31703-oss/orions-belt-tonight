// Where Orion's Belt is, for any place and time.
// Star and Sun coordinates come from Astronomy Engine. This file turns them
// into "how high, which way, and is it dark enough".
import * as A from '../vendor/astronomy.js';

const RAD = Math.PI / 180;
const HOUR = 36e5, MIN = 6e4, DAY = 864e5;

// Alnilam, the middle star. Right ascension in hours, declination in degrees (J2000).
export const ALNILAM = [5 + 36 / 60 + 12.8135 / 3600, -(1 + 12 / 60 + 6.91 / 3600)];

// The rules behind every "yes" on the site.
export const DARK = -12;      // the Sun must be this far below the horizon, in degrees
export const MIN_HEIGHT = 15; // the Belt must be at least this high, in degrees

const CENTER = new A.Observer(0, 0, 0);

/** Today's coordinates for a star, allowing for the slow wobble of Earth's axis. */
export function starToday(star, ms) {
  A.DefineStar(A.Body.Star1, star[0], star[1], 1000);
  const e = A.Equator(A.Body.Star1, new Date(ms), CENTER, true, true);
  return { ra: e.ra, dec: e.dec };
}

function sunToday(ms) {
  const e = A.Equator(A.Body.Sun, new Date(ms), CENTER, true, true);
  return { ra: e.ra, dec: e.dec };
}

const siderealHours = ms => A.SiderealTime(new Date(ms));

/** Height, compass direction and tilt of a point in the sky. `sid` is Greenwich sidereal time in hours. */
export function place(p, lat, lon, sid) {
  const H = ((sid - p.ra) * 15 + lon) * RAD, f = lat * RAD, d = p.dec * RAD;
  const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)) / RAD;
  const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H)) / RAD;
  return {
    alt, az: (az + 360) % 360,
    tilt: Math.atan2(Math.sin(H), Math.tan(f) * Math.cos(d) - Math.sin(d) * Math.cos(H)),
  };
}

/** The air bends starlight, lifting things near the horizon by about half a degree. */
export const lift = alt => alt < -1 ? 0 : A.Refraction('normal', alt);

export function skyAt(ms, spot, star = starToday(ALNILAM, ms)) {
  const sid = siderealHours(ms), b = place(star, spot.lat, spot.lon, sid);
  return { ...b, alt: b.alt + lift(b.alt), sid, sun: place(sunToday(ms), spot.lat, spot.lon, sid).alt };
}

export const isUpInDark = s => s.sun < DARK && s.alt >= MIN_HEIGHT;

/* ---------- local time ---------- */
const parts = {};
export function localParts(ms, tz) {
  const f = parts[tz] ??= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const o = Object.fromEntries(f.formatToParts(new Date(ms)).map(p => [p.type, +p.value]));
  return { y: o.year, m: o.month, d: o.day, h: o.hour, min: o.minute };
}
/** The moment a local clock shows this date and hour. Handles clock changes. */
export function fromLocal(y, m, d, h, tz) {
  const want = Date.UTC(y, m - 1, d, h);
  let t = want;
  for (let i = 0; i < 2; i++) {
    const p = localParts(t, tz);
    t += want - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  }
  return t;
}
export const clock = (ms, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(ms).replace(/\u202f/g, ' ');

/* ---------- one night ---------- */
/** The night `now` belongs to: this one until the Sun is up, then the next. Whole hours, noon to noon at most. */
export function nightWindow(now, spot) {
  const p = localParts(now, spot.tz);
  let noon = fromLocal(p.y, p.m, p.d, 12, spot.tz);
  if (now < noon) {
    const sunUp = place(sunToday(now), spot.lat, spot.lon, siderealHours(now)).alt > -0.8;
    if (!sunUp) noon = fromLocal(p.y, p.m, p.d - 1, 12, spot.tz);
  }
  const sun = sunToday(noon + 12 * HOUR), up = [];
  for (let t = noon; t <= noon + DAY; t += 5 * MIN) up.push([t, place(sun, spot.lat, spot.lon, siderealHours(t)).alt > -0.8]);
  const down = up.filter(u => !u[1]);
  let start = noon + 6 * HOUR, end = noon + 18 * HOUR; // no sunset or no sunrise: show evening to morning
  if (down.length && down.length < up.length) { start = down[0][0]; end = down[down.length - 1][0]; }
  start = noon + Math.floor((start - noon) / HOUR) * HOUR;
  end = noon + Math.ceil((end - noon) / HOUR) * HOUR;
  if (end - start < 6 * HOUR) { start -= HOUR; end += HOUR; }
  return { noon, start, end };
}

/** The whole night in 5-minute steps. */
export function traceNight(win, spot) {
  const star = starToday(ALNILAM, win.start), out = [];
  for (let t = win.start; t <= win.end; t += 5 * MIN) out.push({ t, ...skyAt(t, spot, star) });
  return out;
}

/** Rise, highest point and set of Alnilam after `from`. Null when it never does. */
export function events(from, spot) {
  A.DefineStar(A.Body.Star1, ALNILAM[0], ALNILAM[1], 1000);
  const o = new A.Observer(spot.lat, spot.lon, 0), at = new Date(from);
  const top = A.SearchHourAngle(A.Body.Star1, o, 0, at, 1);
  // Search either side of the highest point, so all three belong to the same pass.
  const t0 = top.time.date.getTime();
  const rise = A.SearchRiseSet(A.Body.Star1, o, +1, new Date(t0 - 13 * HOUR), 1);
  const set = A.SearchRiseSet(A.Body.Star1, o, -1, new Date(t0), 1);
  return { rise: rise && rise.date.getTime(), top: t0, topAlt: top.hor.altitude, set: set && set.date.getTime() };
}

/* ---------- the year ---------- */
/** Hours the Belt can be seen on the night that starts at `noon`. */
export function hoursVisible(noon, spot, step = 10) {
  const star = starToday(ALNILAM, noon), sun = sunToday(noon + 12 * HOUR);
  let n = 0;
  for (let t = noon; t < noon + DAY; t += step * MIN) {
    const sid = siderealHours(t);
    if (place(sun, spot.lat, spot.lon, sid).alt < DARK && place(star, spot.lat, spot.lon, sid).alt >= MIN_HEIGHT) n++;
  }
  return n * step / 60;
}
/** The next night with at least half an hour of the Belt, or null if there is none in a year. */
export function nextSeason(noon, spot) {
  for (let d = 1; d <= 366; d++) if (hoursVisible(noon + d * DAY, spot) >= 0.5) return noon + d * DAY;
  return null;
}
