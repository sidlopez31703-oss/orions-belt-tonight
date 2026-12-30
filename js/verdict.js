// Turns a night of sky positions and cloud into one answer. No page code here, so it can be tested.
import { isUpInDark } from './sky.js';

export const CLEAR = 40, CLOUDY = 70; // percent cloud
const MIN = 6e4;

/**
 * path: the night in 5-minute steps. cloud: t => {mean, lo, hi} or null. now: the current time.
 * late: a time after which each minute counts against an option, so 9 PM beats 3 AM.
 */
export function decide(path, cloud, now, late) {
  const up = path.filter(isUpInDark);
  if (!up.length) return { kind: 'season' };
  const left = up.filter(p => p.t >= now - 5 * MIN);
  if (!left.length) return { kind: 'over' };
  let best = null, known = false;
  for (const p of left) {
    const c = cloud(p.t);
    if (c) known = true;
    const score = p.alt - (c ? c.mean : 50) * 1.2 - Math.max(0, p.t - late) / MIN * 0.12;
    if (!best || score > best.score) best = { ...p, c, score };
  }
  if (!known || !best.c) return { kind: 'unknown', best };
  const kind = best.c.mean < CLEAR ? 'yes' : best.c.mean < CLOUDY ? 'maybe' : 'no';
  return { kind, best, split: best.c.hi - best.c.lo >= 40 };
}

/** Stretches of the night, as [first, last] positions in the path, that are dark, high enough and clear enough. */
export function goodRuns(path, cloud, now) {
  const runs = [];
  path.forEach((p, i) => {
    const c = cloud(p.t);
    if (!isUpInDark(p) || (c && c.mean >= CLEAR) || p.t < now - 5 * MIN) return;
    const r = runs[runs.length - 1];
    if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]);
  });
  return runs;
}

const dirs = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const facing = p => p.alt > 75 ? 'almost straight up' : dirs[Math.round(p.az / 45) % 8];
export const fists = alt => { const n = Math.max(1, Math.round(alt / 10)); return `${n} fist${n > 1 ? 's' : ''}`; };
