// The Track page: a sighting log kept on this device, and the year ahead.
import { $, store, esc, toast } from './page.js';
import { hoursVisible, fromLocal, localParts } from './sky.js';
import { state, now, onChange } from './tonight.js';

let log = store.get('belt-log') ?? [];
if (!Array.isArray(log)) log = [];
const F = ['f-date', 'f-sky', 'f-place', 'f-note'];
const today = () => { const p = localParts(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };

function list() {
  log.sort((a, b) => a.d < b.d ? 1 : -1);
  $('list').innerHTML = log.map((r, i) => `<li><time datetime="${esc(r.d)}">${esc(new Date(r.d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</time><div><b>${esc(r.p)}</b> <span class="soft">${esc(r.s)}</span><p>${esc(r.n)}</p></div><button data-i="${i}" aria-label="Delete sighting at ${esc(r.p)}">Delete</button></li>`).join('');
  $('lognote').textContent = log.length ? '' : 'No sightings yet. Next time you spot the Belt, note it here.';
}
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  log.splice(+b.dataset.i, 1); store.set('belt-log', log); list(); toast('Sighting deleted.');
};
const draft = store.get('belt-draft');
if (Array.isArray(draft)) F.forEach((f, i) => { if (draft[i]) $(f).value = draft[i]; });
if (!$('f-date').value) $('f-date').value = today();
$('add').oninput = () => store.set('belt-draft', F.map(f => $(f).value));
$('add').onsubmit = e => {
  e.preventDefault();
  log.push({ d: $('f-date').value, p: $('f-place').value.trim(), s: $('f-sky').value, n: $('f-note').value.trim() });
  store.set('belt-log', log); store.set('belt-draft', null);
  e.target.reset(); $('f-date').value = today(); list(); toast('Sighting saved.');
};

function season() {
  const { spot } = state, y = localParts(now(), spot.tz).y, first = fromLocal(y, 1, 1, 12, spot.tz), WEEK = 7 * 864e5;
  const hrs = Array.from({ length: 52 }, (_, w) => hoursVisible(first + w * WEEK, spot)), max = Math.max(...hrs), cur = Math.min(51, Math.floor((now() - first + 432e5) / WEEK));
  const name = w => { const d = new Date(first + w * WEEK), n = d.getUTCDate(); return (n < 11 ? 'early ' : n < 21 ? 'mid-' : 'late ') + d.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }); };
  $('seasonh').textContent = `When to look from ${spot.name === 'Your location' ? 'where you are' : spot.name}`;
  if (max < .5) { $('seasonp').textContent = 'The Belt never climbs high enough into a dark sky here.'; $('year').replaceChildren(); $('months').replaceChildren(); return; }
  // the longest hidden stretch, allowing it to run over New Year
  let best = [0, 0];
  for (let i = 0; i < 52; i++) { let n = 0; while (n < 52 && hrs[(i + n) % 52] < .5) n++; if (n > best[1]) best = [i, n]; }
  $('seasonp').textContent = `Each bar is how long the Belt can be seen that night, up to ${Math.round(max)} hours.${best[1] ? ` It's hidden from about ${name(best[0])} to ${name((best[0] + best[1] - 1) % 52)}.` : ''} Gold marks this week.`;
  $('year').innerHTML = hrs.map((h, i) => `<i class="${i === cur ? 'now' : ''}" style="height:${h / max * 100}%" title="Week of ${new Date(first + i * WEEK).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}: ${h.toFixed(1)} hours"></i>`).join('');
  $('year').setAttribute('aria-label', $('seasonp').textContent);
  $('months').innerHTML = [...'JFMAMJJASOND'].map(m => `<span>${m}</span>`).join('');
}
let key = '';
onChange(() => { const k = `${state.spot.lat},${state.spot.lon},${state.win.noon}`; if (k !== key) { key = k; season(); } });
list();
