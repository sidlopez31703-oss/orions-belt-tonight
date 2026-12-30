// Starts the site and switches between pages.
import { $ } from './page.js';
import { state, setSpot, paint } from './tonight.js';
import './track.js';
import { showExplore, drawMap } from './explore.js';
import { showData } from './data.js';

const pages = ['tonight', 'explore', 'track', 'data'];
function route() {
  const page = pages.find(p => `#${p}` === location.hash) ?? 'tonight';
  for (const p of pages) $(`p-${p}`).hidden = p !== page;
  document.querySelectorAll('nav a').forEach(a => a.hash === `#${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
  if (page === 'tonight') paint();
  if (page === 'explore') showExplore();
  if (page === 'data') showData();
}
addEventListener('hashchange', route);
$('red').onclick = () => $('red').setAttribute('aria-pressed', document.body.classList.toggle('redlight'));

setSpot(state.spot);
route();
let wide = 0;
const watch = new ResizeObserver(() => { paint(); drawMap(); if (innerWidth !== wide) { wide = innerWidth; if (!$('p-data').hidden) showData(); } });
watch.observe($('sky')); watch.observe($('map'));
document.fonts?.ready.then(() => { paint(); drawMap(); });
