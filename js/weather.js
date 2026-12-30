// Cloud forecasts from Open-Meteo. Three weather services are asked at once,
// so the page can say when they disagree.
export const MODELS = [
  { id: 'ecmwf_ifs025', name: 'European (ECMWF)', color: '#5b8def' },
  { id: 'gfs_seamless', name: 'American (GFS)', color: '#d9822b' },
  { id: 'icon_seamless', name: 'German (ICON)', color: '#3fae8c' },
];
const HOUR = 36e5;

/** Turn Open-Meteo's answer into one entry per hour: average, lowest, highest and each service's own figure. */
export function readForecast(json) {
  const h = json?.hourly;
  if (!Array.isArray(h?.time)) throw new Error('No hourly forecast');
  const keys = Object.keys(h).filter(k => k.startsWith('cloud_cover'));
  const hours = new Map();
  h.time.forEach((sec, i) => {
    const each = {};
    for (const k of keys) {
      const v = h[k][i];
      if (typeof v === 'number') each[k.replace(/^cloud_cover_?/, '') || 'best'] = v;
    }
    const v = Object.values(each);
    if (v.length) hours.set(sec * 1000, { mean: v.reduce((a, b) => a + b, 0) / v.length, lo: Math.min(...v), hi: Math.max(...v), each });
  });
  if (!hours.size) throw new Error('Empty forecast');
  return hours;
}

/** The forecast for the hour that contains `ms`, or null. Forecast hours can start on the half hour in some time zones. */
export function cloudAt(hours, ms) {
  if (!hours) return null;
  return hours.get(Math.floor(ms / HOUR) * HOUR) ?? hours.get(Math.floor(ms / HOUR) * HOUR + HOUR / 2) ?? hours.get(Math.floor(ms / HOUR) * HOUR - HOUR / 2) ?? null;
}

const kept = new Map();
async function ask(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000) });
  const json = await r.json().catch(() => ({}));
  if (!r.ok || json.error) throw Object.assign(new Error(json.reason || `Weather service answered ${r.status}`), { status: r.status });
  return json;
}
export async function getForecast({ lat, lon }) {
  const key = `${lat},${lon}`, old = kept.get(key);
  if (old && Date.now() - old.at < 30 * 6e4) return old.hours; // don't ask again within half an hour
  const base = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=cloud_cover&timeformat=unixtime&past_days=1&forecast_days=3`;
  let json;
  try { json = await ask(`${base}&models=${MODELS.map(m => m.id).join(',')}`); }
  catch (e) { if (e.status !== 400) throw e; json = await ask(base); } // a service was renamed: use the standard mix
  const hours = readForecast(json);
  kept.set(key, { at: Date.now(), hours });
  return hours;
}

export async function findPlaces(text, signal) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(text)}`, { signal });
  if (!r.ok) throw new Error('Search failed');
  return ((await r.json()).results ?? []).filter(p => p.timezone).map(p => ({
    name: p.name, more: [p.admin1, p.country].filter(Boolean).join(', '), lat: round(p.latitude), lon: round(p.longitude), tz: p.timezone,
  }));
}
/** About 10 km. Plenty for stars and clouds, and it keeps exact locations private. */
export const round = x => Math.round(x * 10) / 10;
