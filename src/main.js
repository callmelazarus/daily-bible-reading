import './style.css';
import { plans, getReadings } from './plans.js';
import { shiftDay, toIso, fromIso } from './dates.js';
import { fetchPassage as defaultFetch } from './api.js';
import { TRANSLATIONS, DEFAULT_TRANSLATION } from '../lib/bible.js';

const SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
const SHORT = ['OT', 'NT', 'Psalm', 'Proverbs'];

export function createApp(root, deps = {}) {
  const fetchPassage = deps.fetchPassage || defaultFetch;
  const plan = plans[0];
  const saved = localStorage.getItem('translation');
  let translation = saved in TRANSLATIONS ? saved : DEFAULT_TRANSLATION;
  const storedScale = SCALES.indexOf(Number(localStorage.getItem('textScale')));
  let scaleIdx = storedScale === -1 ? SCALES.indexOf(1) : storedScale;
  let day = new Date();
  let tab = 0;
  let controller = null;
  let seq = 0;

  root.innerHTML = `<div class="wrap">
    <div class="top">
      <select aria-label="Plan"><option>${plan.name}</option><option disabled>Chronological (soon)</option><option disabled>M'Cheyne (soon)</option></select>
      <div class="tools">
        <button class="size-down" aria-label="Smaller text">−</button><button class="size-up" aria-label="Larger text">+</button>
        <select aria-label="Translation">${Object.entries(TRANSLATIONS).map(([k, t]) => `<option value="${k}">${k.toUpperCase()}</option>`).join('')}</select>
      </div>
    </div>
    <div class="date"><h1></h1>
      <div class="nav"><button class="prev">‹ Prev</button><input type="date" aria-label="Pick a date"><button class="today">Today</button><button class="next">Next ›</button></div>
    </div>
    <div class="tabs"></div>
    <div class="read"><h2></h2><div class="tr"></div><div class="passage"></div></div>
    <div class="cr"><span class="pc"></span><br>${plan.copyright}</div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  $('select[aria-label=Translation]').value = translation;

  function applyScale() {
    $('.read').style.setProperty('--scale', String(SCALES[scaleIdx]));
    $('.size-down').disabled = scaleIdx === 0;
    $('.size-up').disabled = scaleIdx === SCALES.length - 1;
  }
  const bump = (n) => {
    scaleIdx = Math.min(SCALES.length - 1, Math.max(0, scaleIdx + n));
    localStorage.setItem('textScale', String(SCALES[scaleIdx]));
    applyScale();
  };
  $('.size-down').onclick = () => bump(-1);
  $('.size-up').onclick = () => bump(1);
  applyScale();

  function renderHeader() {
    const readings = getReadings(plan, day);
    $('h1').textContent = day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('input[type=date]').value = toIso(day);
    $('.today').classList.toggle('is-today', toIso(day) === toIso(new Date()));
    $('.tabs').innerHTML = readings.map((r, i) =>
      `<button class="tab${i === tab ? ' on' : ''}" data-i="${i}"><div class="s">${SHORT[i]}</div><div class="k">${r.label}</div><div class="r">${r.ref}</div></button>`).join('');
    $('.read h2').textContent = readings[tab].ref;
    $('.tr').textContent = TRANSLATIONS[translation].name;
    return readings[tab].ref;
  }

  async function load() {
    const ref = renderHeader();
    controller?.abort();
    controller = new AbortController();
    const mine = ++seq;
    const box = $('.passage');
    box.innerHTML = '<p class="err">Loading…</p>';
    $('.pc').textContent = '';
    try {
      const data = await fetchPassage(ref, translation, controller.signal);
      if (mine !== seq) return;
      box.innerHTML = data.html;
      $('.pc').textContent = data.copyright;
    } catch (e) {
      if (mine !== seq) return;
      box.innerHTML = '';
      const p = document.createElement('p');
      p.className = 'err';
      p.textContent = e.message || 'Could not load this passage.';
      const b = document.createElement('button');
      b.className = 'retry';
      b.textContent = 'Retry';
      b.onclick = load;
      p.append(b);
      box.append(p);
    }
  }

  const toTop = () => window.scrollTo(0, 0);
  const selectDay = (d) => { day = d; tab = 0; toTop(); load(); };
  const selectTab = (i) => { tab = i; toTop(); load(); };

  $('select[aria-label=Translation]').onchange = (e) => {
    translation = e.target.value;
    localStorage.setItem('translation', translation);
    load();
  };
  $('.prev').onclick = () => selectDay(shiftDay(day, -1));
  $('.next').onclick = () => selectDay(shiftDay(day, 1));
  $('.today').onclick = () => selectDay(new Date());
  $('input[type=date]').onchange = (e) => { const d = fromIso(e.target.value); if (d) selectDay(d); };
  $('.tabs').onclick = (e) => { const t = e.target.closest('.tab'); if (t) selectTab(+t.dataset.i); };

  load();
  return { selectDay, selectTab };
}

if (typeof document !== 'undefined' && document.getElementById('app')) {
  createApp(document.getElementById('app'));
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && import.meta.env?.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}
