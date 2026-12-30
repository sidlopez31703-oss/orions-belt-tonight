// The Data page: how accurate the star times are, tonight's forecasts side by side, and the whole year at every latitude.
import { $, esc } from './page.js';
import { state, now, onChange } from './tonight.js';
import { hoursVisible, clock, fromLocal, localParts } from './sky.js';
import { MODELS, cloudAt } from './weather.js';

const HOUR = 36e5;
let shown = false, heatKey = '';

/* ---------- accuracy ---------- */
async function accuracy() {
  let a;
  try { a = await (await fetch('data/accuracy.json')).json(); }
  catch { $('d-lead').textContent = "The accuracy results didn't load. Refresh to try again."; return; }
  const top = (Math.ceil(a.worst_seconds * 10) / 10).toFixed(1);
  $('d-title').textContent = `Our star times are within ${top} seconds`;
  $('d-lead').textContent = `We worked out when the Belt rises, peaks and sets on every night of ${a.year} in ${a.cities.length} cities, then compared each time with ${a.checked_with}, a separate astronomy library.`;
  $('nums').innerHTML = [[a.times_checked.toLocaleString('en-US'), 'star times checked'], [`${a.typical_seconds.toFixed(1)} s`, 'typical gap between the two'], [`${a.worst_height_degrees.toFixed(3)}°`, `largest gap in height, over ${a.heights_checked} moments`]].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
  $('d-table').innerHTML = `<table><thead><tr><th>City</th><th>Rises</th><th>Highest</th><th>Sets</th></tr></thead><tbody>${a.cities.map(c => `<tr><td>${esc(c.city)}</td>${['rise', 'highest', 'set'].map(k => `<td>${c[k].worst.toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- tooltips ---------- */
function tipFor(box) {
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.append(tip);
  return {
    show(x, y, lines) {
      tip.replaceChildren(...lines.map(([color, strong, rest]) => {
        const d = document.createElement('div'), b = document.createElement('b');
        if (color) { const i = document.createElement('i'); i.style.background = color; d.append(i); }
        b.textContent = strong; d.append(b, rest ? ` ${rest}` : ''); return d;
      }));
      tip.hidden = false;
      tip.style.left = `${Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, x - tip.offsetWidth / 2))}px`;
      tip.style.top = `${Math.max(0, y - tip.offsetHeight - 14)}px`;
    },
    hide() { tip.hidden = true; },
  };
}

/* ---------- three forecasts ---------- */
function models() {
  const box = $('models'), { start, end } = state.win, tz = state.spot.tz, W = box.clientWidth || 700, H = 260, L = 44, B = 30;
  const rows = []; for (let t = start; t <= end; t += HOUR) { const c = cloudAt(state.hours, t); if (c) rows.push({ t, ...c }); }
  const used = MODELS.filter(m => rows.some(r => m.id in r.each));
  box.replaceChildren(); $('m-key').replaceChildren(); $('m-table').replaceChildren(); $('m-more').hidden = !rows.length;
  if (!rows.length || !used.length) { $('m-lead').textContent = state.weather === 'loading' ? 'Getting the forecasts.' : "The forecasts aren't available right now. Star times still work without them."; $('m-more').hidden = true; return; }
  const gap = rows.reduce((a, r) => r.hi - r.lo > a.hi - a.lo ? r : a);
  $('m-title').textContent = gap.hi - gap.lo >= 40 ? 'The three forecasts disagree tonight' : 'The three forecasts mostly agree tonight';
  $('m-lead').textContent = `Cloud cover for ${state.spot.name === 'Your location' ? 'your location' : state.spot.name}. They're furthest apart at ${clock(gap.t, tz)}, from ${gap.lo}% to ${gap.hi}%.`;
  const X = t => L + (t - start) / (end - start) * (W - L - 8), Y = v => 10 + (100 - v) / 100 * (H - B - 10);
  const every = Math.max(1, Math.ceil(rows.length / (W < 500 ? 4 : 8)));
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc($('m-lead').textContent)}">
   ${[0, 50, 100].map(v => `<line x1="${L}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#33436f"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${v}%</text>`).join('')}
   ${rows.filter((_, i) => i % every === 0).map(r => `<text x="${X(r.t)}" y="${H - 6}" text-anchor="middle">${clock(r.t, tz).replace(':00', '')}</text>`).join('')}
   ${used.map(m => { const p = rows.filter(r => m.id in r.each); return `<polyline fill="none" stroke="${m.color}" stroke-width="2" stroke-linejoin="round" points="${p.map(r => `${X(r.t)},${Y(r.each[m.id])}`).join(' ')}"/>`; }).join('')}
   <line id="hair" y1="10" y2="${H - B}" stroke="#e6eeff" stroke-dasharray="3 4" visibility="hidden"/></svg>`;
  $('m-key').innerHTML = used.map(m => `<span><i style="background:${m.color}"></i>${m.name}</span>`).join('');
  const tip = tipFor(box), hair = box.querySelector('#hair');
  box.onpointermove = e => {
    const x = e.clientX - box.getBoundingClientRect().left, r = rows.reduce((a, b) => Math.abs(X(b.t) - x) < Math.abs(X(a.t) - x) ? b : a);
    hair.setAttribute('x1', X(r.t)); hair.setAttribute('x2', X(r.t)); hair.setAttribute('visibility', 'visible');
    tip.show(X(r.t), 90, [[null, clock(r.t, tz)], ...used.filter(m => m.id in r.each).map(m => [m.color, `${r.each[m.id]}%`, m.name])]);
  };
  box.onpointerleave = () => { tip.hide(); hair.setAttribute('visibility', 'hidden'); };
  $('m-table').innerHTML = `<table><thead><tr><th>Time</th>${used.map(m => `<th>${m.name.match(/\((.+)\)/)[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${clock(r.t, tz)}</td>${used.map(m => `<td>${r.each[m.id] ?? 'None'}${m.id in r.each ? '%' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- every latitude, every week ---------- */
const RAMP = ['#14214a', '#22396f', '#325397', '#4870bd', '#6b92dc', '#9db9f2', '#dbe7ff'];
const shade = h => h < .5 ? RAMP[0] : RAMP[Math.min(6, 1 + Math.floor(h / 2))];
let grid = null;
function heat() {
  const box = $('heat'), W = box.clientWidth || 700, L = 44, top = 8, rowsN = 33, ch = W < 500 ? 9 : 12, H = top + rowsN * ch + 28, cw = (W - L) / 52;
  const y = localParts(now(), state.spot.tz).y, first = Date.UTC(y, 0, 1, 12);
  // Longitude 0 is enough: the season depends on latitude and date.
  grid ??= Array.from({ length: rowsN }, (_, r) => { const lat = 80 - r * 5; return { lat, h: Array.from({ length: 52 }, (_, w) => hoursVisible(first + w * 7 * 864e5, { lat, lon: 0 }, 15)) }; });
  const lat = state.spot.lat, yOf = v => top + (80 - v) / 5 * ch + ch / 2, week = Math.min(51.9, (now() - first + 432e5) / 6048e5);
  const label = v => v === 0 ? 'Equator' : `${Math.abs(v)}°${v > 0 ? 'N' : 'S'}`;
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hours the Belt can be seen each night, by latitude and week of the year">
   ${grid.map((g, r) => g.h.map((h, w) => `<rect x="${(L + w * cw).toFixed(1)}" y="${top + r * ch}" width="${(cw - 1).toFixed(1)}" height="${ch - 1}" fill="${shade(h)}"/>`).join('')).join('')}
   ${[60, 30, 0, -30, -60].map(v => `<text x="${L - 6}" y="${yOf(v) + 5}" text-anchor="end">${v ? label(v) : '0°'}</text>`).join('')}
   ${[...'JFMAMJJASOND'].map((m, i) => `<text x="${L + (i + .5) * (W - L) / 12}" y="${H - 6}" text-anchor="middle">${m}</text>`).join('')}
   ${Math.abs(lat) <= 82 ? `<line x1="${L}" x2="${W}" y1="${yOf(lat)}" y2="${yOf(lat)}" stroke="#f5b554" stroke-width="2"/><circle cx="${L + week * cw}" cy="${yOf(lat)}" r="6" fill="#f5b554" stroke="#0a1128" stroke-width="2"/>` : ''}</svg>`;
  $('h-lead').textContent = `Brighter squares mean more hours in view that night. The gold line is ${state.spot.name === 'Your location' ? 'your location' : state.spot.name}, and the dot is this week.`;
  $('h-key').innerHTML = `<span>0 hours<span class="ramp">${RAMP.map(c => `<i style="background:${c}"></i>`).join('')}</span>10 or more</span>`;
  const tip = tipFor(box);
  box.onpointermove = e => {
    const b = box.getBoundingClientRect(), w = Math.floor((e.clientX - b.left - L) / cw), r = Math.floor((e.clientY - b.top - top) / ch);
    if (w < 0 || w > 51 || !grid[r]) return tip.hide();
    tip.show(L + w * cw, top + r * ch, [[null, `${grid[r].h[w].toFixed(1)} hours`], [null, label(grid[r].lat), `week of ${new Date(first + w * 6048e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`]]);
  };
  box.onpointerleave = () => tip.hide();
}

export function showData() {
  if (!shown) { shown = true; accuracy(); }
  models(); heat();
}
onChange(() => { if (!$('p-data').hidden) { models(); heat(); } });
