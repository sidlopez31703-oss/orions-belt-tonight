import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sky from '../js/sky.js';
import { decide, goodRuns, facing } from '../js/verdict.js';
import { readForecast, cloudAt, round } from '../js/weather.js';

const NY = { lat: 40.7, lon: -74, tz: 'America/New_York' }, HOUR = 36e5;
const night = (iso, spot = NY) => { const now = Date.parse(iso), win = sky.nightWindow(now, spot); return { now, win, path: sky.traceNight(win, spot), late: win.noon + 11 * HOUR }; };
const flat = (mean, lo = mean, hi = mean) => () => ({ mean, lo, hi });
const run = (iso, cloud, spot) => { const n = night(iso, spot); return decide(n.path, cloud, n.now, n.late); };

test('clear, patchy and cloudy nights', () => {
  assert.equal(run('2026-12-31T21:00Z', flat(5)).kind, 'yes');
  assert.equal(run('2026-12-31T21:00Z', flat(55)).kind, 'maybe');
  assert.equal(run('2026-12-31T21:00Z', flat(95)).kind, 'no');
});
test('exact cutoffs', () => {
  assert.equal(run('2026-12-31T21:00Z', flat(39.9)).kind, 'yes');
  assert.equal(run('2026-12-31T21:00Z', flat(40)).kind, 'maybe');
  assert.equal(run('2026-12-31T21:00Z', flat(70)).kind, 'no');
});
test('no forecast still gives a direction and time', () => {
  const v = run('2026-12-31T21:00Z', () => null);
  assert.equal(v.kind, 'unknown'); assert.equal(facing(v.best), 'south');
});
test('never recommends a time that has passed', () => {
  const v = run('2027-01-01T06:00Z', flat(5));
  assert.ok(v.best.t >= Date.parse('2027-01-01T05:55Z'));
  assert.equal(run('2027-01-01T10:30Z', flat(5)).kind, 'over');
});
test('picks the clear gap', () => {
  const gap = Date.parse('2027-01-01T01:00Z');
  const v = run('2026-12-31T21:00Z', t => t >= gap && t < gap + HOUR ? { mean: 5, lo: 0, hi: 10 } : { mean: 95, lo: 90, hi: 100 });
  assert.ok(v.best.t >= gap && v.best.t < gap + HOUR); assert.equal(v.kind, 'yes');
});
test('says when forecasts disagree', () => {
  assert.equal(run('2026-12-31T21:00Z', flat(35, 5, 90)).split, true);
  assert.equal(run('2026-12-31T21:00Z', flat(35, 30, 40)).split, false);
});
test('June is out of season, and Sydney faces north', () => {
  assert.equal(run('2027-06-15T22:00Z', flat(0)).kind, 'season');
  assert.match(facing(run('2026-12-31T08:00Z', flat(0), { lat: -33.9, lon: 151.2, tz: 'Australia/Sydney' }).best), /north/);
});
test('good runs are dark, high and clear', () => {
  const n = night('2026-12-31T21:00Z');
  for (const [a, b] of goodRuns(n.path, flat(10), n.now)) for (let i = a; i <= b; i++) assert.ok(n.path[i].sun < -12 && n.path[i].alt >= 15);
  assert.equal(goodRuns(n.path, flat(80), n.now).length, 0);
});
test('reads a forecast from several services, with gaps', () => {
  const h = readForecast({ hourly: { time: [3600, 7200, 10800], cloud_cover_a: [10, null, null], cloud_cover_b: [30, 50, null] } });
  assert.deepEqual(h.get(36e5), { mean: 20, lo: 10, hi: 30, each: { a: 10, b: 30 } });
  assert.equal(h.get(72e5).mean, 50); assert.equal(h.has(108e5), false);
  assert.equal(cloudAt(h, 36e5 + 59 * 6e4).mean, 20); assert.equal(cloudAt(h, 108e5), null); assert.equal(cloudAt(null, 0), null);
  assert.throws(() => readForecast({ error: true }));
  assert.throws(() => readForecast({ hourly: { time: [1], cloud_cover: [null] } }));
});
test('locations are rounded before they are sent', () => assert.equal(round(40.71278), 40.7));
