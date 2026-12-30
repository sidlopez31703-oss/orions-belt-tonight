// Writes the site's own answers for five cities, every night for a year,
// so compare.py can check them against Astropy.
import { writeFileSync } from 'node:fs';
import { events, skyAt } from '../js/sky.js';

const cities = [['New York', 40.71, -74.01], ['London', 51.51, -0.13], ['Sydney', -33.87, 151.21], ['Nairobi', -1.29, 36.82], ['Reykjavik', 64.15, -21.94]];
const rows = [];
for (const [city, lat, lon] of cities) {
  for (let d = 0; d < 365; d++) {
    const from = Date.UTC(2027, 0, 1 + d), e = events(from, { lat, lon });
    const t = from + ((d * 7919) % 1440) * 6e4, s = skyAt(t, { lat, lon }); // a scattered time of day
    rows.push([city, lat, lon, from, e.rise, e.top, e.set, t, s.alt, s.az, s.sun]);
  }
}
writeFileSync(process.argv[2] ?? 'site-answers.json', JSON.stringify(rows));
console.log(rows.length, 'nights written');
