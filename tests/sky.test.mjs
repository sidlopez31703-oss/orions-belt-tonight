import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../vendor/astronomy.js';
import * as sky from '../js/sky.js';

const NY = { lat: 40.7, lon: -74, tz: 'America/New_York' };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} vs ${b}`);

test('our height and direction match Astronomy Engine\'s own', () => {
  A.DefineStar(A.Body.Star2, ...sky.ALNILAM, 1000);
  for (const [lat, lon] of [[40.7, -74], [-33.9, 151.2], [64.1, -21.9], [-1.3, 36.8]]) for (let h = 0; h < 24; h += 3) {
    const t = new Date(Date.UTC(2027, 1, 3, h)), o = new A.Observer(lat, lon, 0), e = A.Equator(A.Body.Star2, t, o, true, true);
    const want = A.Horizon(t, o, e.ra, e.dec, 'normal'), got = sky.skyAt(+t, { lat, lon });
    if (want.altitude < 0) continue;
    near(got.alt, want.altitude, 0.01, 'height');
    if (want.altitude < 85) near(Math.abs(((got.az - want.azimuth + 540) % 360) - 180), 0, 0.05, 'direction');
  }
});
test('local time survives a clock change', () => {
  const t = sky.fromLocal(2027, 3, 14, 12, NY.tz); // clocks go forward that morning
  assert.equal(new Date(t).toISOString(), '2027-03-14T16:00:00.000Z');
  assert.equal(new Date(sky.fromLocal(2027, 1, 1, 12, 'Asia/Kolkata')).toISOString(), '2027-01-01T06:30:00.000Z');
});
test('after midnight it is still the same night, and after sunrise it is the next', () => {
  const eve = sky.nightWindow(Date.parse('2027-01-01T02:00Z'), NY), late = sky.nightWindow(Date.parse('2027-01-01T08:00Z'), NY), morning = sky.nightWindow(Date.parse('2027-01-01T14:00Z'), NY);
  assert.equal(eve.noon, late.noon);
  assert.equal(morning.noon - eve.noon, 864e5);
  assert.ok(eve.start < Date.parse('2026-12-31T21:40Z') && eve.end > Date.parse('2027-01-01T12:15Z'), 'covers sunset to sunrise');
});
test('places with no sunset or no sunrise still get a night', () => {
  for (const now of ['2027-06-21T12:00Z', '2026-12-31T12:00Z']) {
    const w = sky.nightWindow(Date.parse(now), { lat: 69.6, lon: 19, tz: 'Europe/Oslo' });
    assert.ok(w.end - w.start >= 6 * 36e5 && w.end - w.start <= 24 * 36e5);
  }
});
test('the seasons are right', () => {
  const noon = Date.parse('2027-06-15T16:00Z');
  assert.equal(sky.hoursVisible(noon, NY), 0);
  const back = new Date(sky.nextSeason(noon, NY));
  assert.equal(back.getUTCMonth(), 7, 'back in August from New York');
  assert.equal(sky.nextSeason(noon, { lat: 85, lon: 0 }), null);
  assert.ok(sky.hoursVisible(Date.parse('2026-12-31T17:00Z'), NY) > 8);
});
test('the published accuracy file backs up what the page says', () => {
  const a = JSON.parse(readFileSync(new URL('../data/accuracy.json', import.meta.url)));
  assert.equal(a.times_checked, 365 * 3 * a.cities.length);
  assert.ok(a.worst_seconds < 1);
});
