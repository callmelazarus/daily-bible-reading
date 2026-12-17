import './style.css';
import { plans, getReadings } from './plans.js';
import { shiftDay, toIso, fromIso } from './dates.js';
import { fetchPassage as defaultFetch } from './api.js';

const ESV_NOTICE = 'Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Used by permission.';
const SHORT = ['OT', 'NT', 'Psalm', 'Proverbs'];

export function createApp(root, deps = {}) {
  const fetchPassage = deps.fetchPassage || defaultFetch;
  const plan = plans[0];
  let day = new Date();
  let tab = 0;
  let controller = null;
  let seq = 0;

  root.innerHTML = `<div class="wrap">
    <div class="top">
      <select aria-label="Plan"><option>${plan.name}</option><option disabled>Chronological (soon)</option><option disabled>M'Cheyne (soon)</option></select>
      <select aria-label="Translation"><option>ESV</option></select>
    </div>
    <div class="date"><h1></h1><small></small>
      <div class="nav"><button class="prev">‹ Prev</button><input type="date" aria-label="Pick a date"><button class="today">Today</button><button class="next">Next ›</button></div>
    </div>
    <div class="tabs"></div>
    <div class="read"><h2></h2><div class="tr">English Standard Version</div><div class="passage"></div></div>
    <div class="cr">${ESV_NOTICE} · <a href="https://www.esv.org">esv.org</a><br>${plan.copyright}</div>
  </div>`;
  const $ = (s) => root.querySelector(s);

  function renderHeader() {
    const readings = getReadings(plan, day);
    $('h1').textContent = day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('small').textContent = toIso(day) === toIso(new Date()) ? 'Today' : String(day.getFullYear());
    $('input[type=date]').value = toIso(day);
    $('.tabs').innerHTML = readings.map((r, i) =>
      `<button class="tab${i === tab ? ' on' : ''}" data-i="${i}"><div class="s">${SHORT[i]}</div><div class="k">${r.label}</div><div class="r">${r.ref}</div></button>`).join('');
    $('.read h2').textContent = readings[tab].ref;
    return readings[tab].ref;
  }

  async function load() {
    const ref = renderHeader();
    controller?.abort();
    controller = new AbortController();
    const mine = ++seq;
    const box = $('.passage');
    box.innerHTML = '<p class="err">Loading…</p>';
    try {
      const data = await fetchPassage(ref, controller.signal);
      if (mine !== seq) return;
      box.innerHTML = data.html;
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
