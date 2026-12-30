// The Tonight page.
import { $, toast, store, esc } from './page.js';
import * as sky from './sky.js';
import { getForecast, cloudAt, findPlaces, round } from './weather.js';
import { decide, goodRuns, facing, fists } from './verdict.js';
import { drawScene, loadPhotos } from './scene.js';

const HOUR = 36e5, STEP = 5 * 6e4;
const CITIES = [
  ['New York', 40.7, -74, 'America/New_York'], ['Los Angeles', 34.1, -118.2, 'America/Los_Angeles'], ['Chicago', 41.9, -87.6, 'America/Chicago'], ['Denver', 39.7, -105, 'America/Denver'],
  ['Toronto', 43.7, -79.4, 'America/Toronto'], ['Mexico City', 19.4, -99.1, 'America/Mexico_City'], ['Bogota', 4.6, -74.1, 'America/Bogota'], ['Sao Paulo', -23.5, -46.6, 'America/Sao_Paulo'],
  ['London', 51.5, -0.1, 'Europe/London'], ['Paris', 48.9, 2.4, 'Europe/Paris'], ['Berlin', 52.5, 13.4, 'Europe/Berlin'], ['Madrid', 40.4, -3.7, 'Europe/Madrid'], ['Reykjavik', 64.1, -21.9, 'Atlantic/Reykjavik'], ['Tromso', 69.6, 19, 'Europe/Oslo'],
  ['Lagos', 6.5, 3.4, 'Africa/Lagos'], ['Cairo', 30, 31.2, 'Africa/Cairo'], ['Nairobi', -1.3, 36.8, 'Africa/Nairobi'], ['Cape Town', -33.9, 18.4, 'Africa/Johannesburg'],
  ['Dubai', 25.2, 55.3, 'Asia/Dubai'], ['Mumbai', 19.1, 72.9, 'Asia/Kolkata'], ['Singapore', 1.3, 103.8, 'Asia/Singapore'], ['Tokyo', 35.7, 139.7, 'Asia/Tokyo'], ['Sydney', -33.9, 151.2, 'Australia/Sydney'], ['Auckland', -36.8, 174.8, 'Pacific/Auckland'],
].map(([name, lat, lon, tz]) => ({ name, lat, lon, tz }));

const homeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const saved = store.get('belt-spot');
export const state = {
  spot: saved?.tz && Number.isFinite(saved.lat) ? saved : CITIES.find(c => c.tz === homeZone) ?? CITIES[0],
  win: null, path: [], i: 0, hours: null, weather: 'loading', gold: [], cloud: null, drift: 0,
};
const listeners = [];
export const onChange = f => listeners.push(f);
// ?now=2027-06-15T22:00Z shows the page as it would be at another moment, for testing.
const pretend = Date.parse(new URLSearchParams(location.search).get('now') ?? '');
export const now = () => Number.isNaN(pretend) ? Date.now() : pretend;

const time = t => sky.clock(t, state.spot.tz);
const cloudFor = t => cloudAt(state.hours, t);
const day = (t, opt) => new Intl.DateTimeFormat('en-US', { timeZone: state.spot.tz, ...opt }).format(t);

let turn = 0;
export async function setSpot(spot) {
  state.spot = spot;
  store.set('belt-spot', spot);
  const mine = ++turn;
  state.hours = null; state.weather = 'loading';
  solve();
  try {
    const hours = await getForecast(spot);
    if (mine !== turn) return;
    state.hours = hours; state.weather = 'ok';
  } catch (e) {
    if (mine !== turn) return;
    state.weather = e.status === 429 ? 'busy' : 'failed';
  }
  solve();
}

function solve() {
  const s = state.spot, n = now();
  state.win = sky.nightWindow(n, s);
  state.path = sky.traceNight(state.win, s);
  state.drift = sky.starToday(sky.ALNILAM, state.win.start).ra - sky.ALNILAM[0];
  const verdict = decide(state.path, cloudFor, n, state.win.noon + 11 * HOUR);
  state.gold = goodRuns(state.path, cloudFor, n);
  say(verdict);
  const target = verdict.best?.t ?? Math.min(Math.max(n, state.win.start), state.win.end);
  state.i = Math.max(0, Math.min(state.path.length - 1, Math.round((target - state.win.start) / STEP)));
  $('pick').textContent = s.name;
  $('time').max = state.path.length - 1;
  $('time').value = state.i;
  strip(n); facts(); move();
  listeners.forEach(f => f());
}

function say(v) {
  const b = v.best, tz = state.spot.tz;
  const where = b && (b.alt > 75 ? 'Look almost straight up' : `Face ${facing(b)}`);
  const soon = b && b.t <= now() + 10 * 6e4;
  const when = b && (soon ? 'now' : `at ${time(b.t)}`);
  const high = b && (b.alt > 75 ? 'The Belt will be nearly overhead, so tip your head right back.' : `The Belt will be ${fists(b.alt)} above the horizon. A fist at arm's length is about 10 degrees.`);
  let head, more;
  if (v.kind === 'yes') { head = `Yes. ${where} ${when}.`; more = v.split ? `The forecasts disagree, so check the sky first. ${high}` : high; }
  else if (v.kind === 'maybe') { head = `Maybe. ${where} ${when}.`; more = `That's the best gap, with about ${Math.round(b.c.mean)}% cloud.${v.split ? ' The forecasts disagree.' : ''} ${b.alt > 75 ? '' : `Look ${fists(b.alt)} up.`}`; }
  else if (v.kind === 'no') { head = `Probably not. It looks too cloudy.`; more = v.split ? `The forecasts disagree. If a gap opens, ${where.toLowerCase()} ${when}.` : `If a gap opens, ${where.toLowerCase()} ${when}.`; }
  else if (v.kind === 'unknown') { head = `If it's clear, ${where.toLowerCase()} ${when}.`; more = state.weather === 'loading' ? 'Checking the clouds.' : high; }
  else if (v.kind === 'over') { head = `You've missed it tonight.`; more = `The Belt is too low now, or the sky is too light. Come back this evening.`; }
  else {
    const next = sky.nextSeason(state.win.noon, state.spot);
    if (next === null) { head = `You can't see it well from here.`; more = 'This far north or south, the Belt never climbs high enough into a dark sky.'; }
    else {
      const days = Math.round((next - state.win.noon) / 864e5);
      head = `Not tonight. The Belt is back in ${day(next, { month: 'long' })}.`;
      more = `From here it's too close to the Sun, or the nights are too light. Look again ${days < 2 ? 'tomorrow' : `from about ${day(next, { month: 'long', day: 'numeric' })}`}.`;
    }
  }
  $('answer').textContent = head;
  $('why').textContent = more;
}

function strip(n) {
  const { start, end } = state.win, cols = Math.round((end - start) / HOUR);
  const box = $('hours'); box.replaceChildren();
  const words = [];
  for (let h = 0; h < cols; h++) {
    const t = start + h * HOUR, c = cloudFor(t), el = document.createElement('div');
    if (state.gold.some(([a, b]) => a * STEP < (h + 1) * HOUR && b * STEP >= h * HOUR + STEP)) el.className = 'best';
    if (c) {
      const bar = document.createElement('i'); bar.style.height = `${c.mean}%`; el.append(bar);
      if (c.hi - c.lo >= 10) { const w = document.createElement('b'); w.style.bottom = `${c.lo}%`; w.style.height = `${c.hi - c.lo}%`; el.append(w); }
      words.push(`${time(t)} ${Math.round(c.mean)}%`);
    } else el.classList.add('none');
    box.append(el);
  }
  box.setAttribute('aria-label', words.length ? `Cloud by hour: ${words.join(', ')}` : 'No cloud forecast');
  const jump = Math.max(1, Math.round(cols / 4)), ticks = $('ticks'); ticks.replaceChildren();
  ticks.style.position = 'relative'; ticks.style.height = '20px';
  for (let h = 0; h <= cols; h += jump) {
    if (h > cols - jump / 2 && h !== cols) break;
    const el = document.createElement('span'); el.textContent = time(start + h * HOUR).replace(':00', '');
    el.style.cssText = `white-space:nowrap;position:absolute;left:${h / cols * 100}%;transform:translateX(${h === 0 ? 0 : h === cols ? -100 : -50}%)`;
    ticks.append(el);
  }
  const live = n > start && n < end; $('nowmark').hidden = !live;
  if (live) $('nowmark').style.left = `${(n - start) / (end - start) * 100}%`;
  $('cloudnote').textContent = {
    loading: 'Getting the cloud forecast.',
    ok: `Bars show cloud cover. Thin lines show how far three forecasts differ.${state.gold.length ? ' Gold hours are dark and clear enough to see the Belt.' : ''}`,
    busy: `The weather service has reached its daily limit, so clouds are missing.${state.gold.length ? ' Gold hours are dark enough to see the Belt.' : ''}`,
    failed: `The cloud forecast didn't load, so check the sky yourself.${state.gold.length ? ' Gold hours are dark enough to see the Belt.' : ''}`,
  }[state.weather];
  const src = $('source'); src.replaceChildren();
  if (state.weather === 'ok') { const a = document.createElement('a'); a.href = 'https://open-meteo.com/'; a.textContent = 'Weather data by Open-Meteo.com'; src.append(a); }
}

function facts() {
  const e = sky.events(state.win.noon, state.spot);
  $('facts').innerHTML = [['Night of', day(state.win.noon, { month: 'long', day: 'numeric' })], ['Belt rises', e.rise && time(e.rise)], ['Highest', e.top && `${time(e.top)}, ${Math.round(e.topAlt)}° up`], ['Sets', e.set && time(e.set)]]
    .filter(f => f[1]).map(f => `<span>${f[0]}<b>${esc(f[1])}</b></span>`).join('');
}

export function move() {
  const p = state.path[state.i]; if (!p) return;
  const c = cloudFor(p.t); state.cloud = c ? c.mean : null;
  $('clock').textContent = time(p.t);
  const look = p.alt < 0 ? 'The Belt is below the horizon' : p.alt > 75 ? 'Almost straight up' : `Look ${facing(p)}, ${fists(p.alt)} up`;
  $('spot').textContent = look + (p.alt < 0 ? '' : p.sun > -6 ? '. The sky is too bright' : c ? `. ${Math.round(c.mean)}% cloud` : '');
  $('time').setAttribute('aria-valuetext', `${time(p.t)}, ${look}`);
  $('sky').setAttribute('aria-label', `The night sky at ${time(p.t)}. ${look}`);
  paint();
}
export const paint = () => state.path.length && drawScene($('sky'), state, [$('answer'), $('why')]);

/* ---------- controls ---------- */
let drag = null;
const cv = $('sky');
cv.onpointerdown = e => { drag = { x: e.clientX, i: state.i }; };
cv.onpointermove = e => {
  if (!drag || !e.buttons) return;
  const way = state.spot.lat < -1.2 ? -1 : 1;
  state.i = Math.max(0, Math.min(state.path.length - 1, Math.round(drag.i + way * (e.clientX - drag.x) / cv.clientWidth * 200)));
  $('time').value = state.i; move();
};
cv.onpointerup = cv.onpointercancel = () => { drag = null; };
$('time').oninput = e => { state.i = +e.target.value; move(); };

const box = $('where');
function offer(list, note) {
  const ul = $('found'); ul.replaceChildren();
  for (const p of list) {
    const b = document.createElement('button'), li = document.createElement('li');
    b.textContent = p.more ? `${p.name}, ${p.more}` : p.name;
    b.onclick = () => { box.close(); setSpot({ name: p.name, lat: p.lat, lon: p.lon, tz: p.tz }); };
    li.append(b); ul.append(li);
  }
  if (note) { const li = document.createElement('li'); li.textContent = note; li.className = 'soft'; ul.append(li); }
}
$('pick').onclick = () => { $('q').value = ''; offer(CITIES.slice(0, 5)); box.showModal(); };
$('shut').onclick = () => box.close();
let wait, ctl;
$('q').oninput = e => {
  const text = e.target.value.trim(), low = text.toLowerCase();
  clearTimeout(wait); ctl?.abort();
  const near = CITIES.filter(c => c.name.toLowerCase().startsWith(low)).slice(0, 5);
  offer(text ? near : CITIES.slice(0, 5));
  if (text.length < 2) return;
  wait = setTimeout(async () => {
    ctl = new AbortController();
    try { const got = await findPlaces(text, ctl.signal); offer(got, got.length ? '' : 'No match. Try a larger town nearby.'); }
    catch (err) { if (err.name !== 'AbortError') offer(near, near.length ? '' : "City search isn't available right now. Try a big city, such as London or Tokyo."); }
  }, 300);
};
$('loc').onclick = () => {
  if (!navigator.geolocation) return toast("This browser can't share your location. Search for your town instead.");
  navigator.geolocation.getCurrentPosition(
    p => { box.close(); setSpot({ name: 'Your location', lat: round(p.coords.latitude), lon: round(p.coords.longitude), tz: homeZone }); },
    () => toast("Your location isn't available. Search for your town instead."), { timeout: 10000, maximumAge: 36e5 });
};

/* ---------- finding the Belt ---------- */
const mini = (pts, line, label) => `<svg viewBox="0 0 300 200" aria-hidden="true"><rect width="300" height="200" fill="#121f46"/><g stroke="#f5b554" stroke-width="2.5" stroke-dasharray="3 7">${line}</g>${pts.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c ?? '#fff'}"/>`).join('')}<text x="${label[1]}" y="${label[2]}" fill="#e6eeff" font-family="Barlow,sans-serif" font-size="19" text-anchor="middle">${label[0]}</text></svg>`;
$('find').innerHTML = [
  ['Spot three in a line', 'Look for three stars of about the same brightness, close together and evenly spaced. Few other groups in the sky look like that.', mini([[112, 112, 8], [150, 99, 8.5], [187, 84, 7]], '', ['The Belt', 150, 152])],
  ['Follow them to Sirius', 'Continue the line past Alnitak and you reach Sirius, the brightest star in the night sky.', mini([[212, 62, 5], [232, 54, 5.4], [252, 45, 4.6], [62, 142, 12]], '<path d="M198 69L82 131"/>', ['Sirius', 62, 180])],
  ['Go the other way to Aldebaran', 'Past Mintaka, the line leads towards Aldebaran, the orange eye of Taurus the bull.', mini([[48, 148, 5], [68, 140, 5.4], [88, 131, 4.6], [238, 60, 10, '#ffb27a']], '<path d="M102 124L220 69"/>', ['Aldebaran', 238, 98])],
].map(([h, p, s]) => `<div>${s}<h3>${h}</h3><p>${p}</p></div>`).join('');

loadPhotos(paint);
setInterval(() => { if (document.visibilityState === 'visible' && now() > state.win.end) setSpot(state.spot); }, 6e4);
