import './style.css';
import { plans, getPlan, getReadings } from './plans.js';
import { shiftDay, toIso, fromIso } from './dates.js';
import { fetchPassage as defaultFetch } from './api.js';
import { renderLanding } from './landing.js';
import { TRANSLATIONS, DEFAULT_TRANSLATION } from '../lib/bible.js';

const SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
const PHONE_LABELS = { 'Old Testament': 'OT', 'New Testament': 'NT' }; // too long for a phone-width tab

export function createApp(root, deps = {}) {
  const fetchPassage = deps.fetchPassage || defaultFetch;
  const plan = getPlan(deps.planId) || plans[0];
  const saved = localStorage.getItem('translation');
  let translation = saved in TRANSLATIONS ? saved : DEFAULT_TRANSLATION;
  const storedScale = SCALES.indexOf(Number(localStorage.getItem('textScale')));
  let scaleIdx = storedScale === -1 ? SCALES.indexOf(1) : storedScale;
  let day = new Date();
  let tab = 0;
  let controller = null;
  let seq = 0;
  let revealed = false; // verses are only requested after the reader taps Show verses
  let loaded = {}; // tab index -> { parts: [{ ref, html, next }], copyright } for this day and translation
  let failure = null; // { tab, message } for the last failed load

  root.innerHTML = `<div class="wrap">
    <div class="top">
      <button class="back">‹ Plans</button>
      <div class="tools">
        <button class="info" aria-label="About this plan" aria-haspopup="dialog">i</button>
        <button class="size-down" aria-label="Smaller text">−</button><button class="size-up" aria-label="Larger text">+</button>
        <select aria-label="Translation">${Object.entries(TRANSLATIONS).map(([k, t]) => `<option value="${k}">${k.toUpperCase()}</option>`).join('')}</select>
      </div>
    </div>
    <div class="date"><h1><span class="day-label"></span> <span class="caret" aria-hidden="true">▾</span><input type="date" aria-label="Pick a date"></h1>
      <div class="nav"><button class="prev">‹ Prev</button><button class="today">Today</button><button class="next">Next ›</button></div>
    </div>
    <div class="tabs"></div>
    <div class="read"><h2></h2><div class="tr"></div><div class="passage"></div></div>
    <div class="cr"><span class="pc"></span><br><span class="pcr"></span></div>
    <dialog class="plan-info" aria-labelledby="plan-info-title"><div class="body"><h2 id="plan-info-title"></h2>
      <div class="info-tabs" role="tablist"><button class="show-about" role="tab">About</button><button class="show-all" role="tab">Full plan</button></div>
      <div class="panel about" role="tabpanel"><div class="text"></div><div class="source">Source: <a target="_blank" rel="noopener noreferrer"></a></div></div>
      <div class="panel all" role="tabpanel" hidden><div class="months"></div><div class="month" hidden><button class="to-months">‹ Months</button><h3></h3><ul></ul></div></div>
      <button class="close" autofocus>Close</button></div></dialog>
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

  const dialog = $('.plan-info');
  $('#plan-info-title').textContent = plan.name;
  $('.plan-info .text').replaceChildren(...plan.description.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
  $('.plan-info .source a').href = plan.link.url;
  $('.plan-info .source a').textContent = plan.link.label;
  const closeInfo = () => (dialog.close ? dialog.close() : dialog.removeAttribute('open'));
  // Keeps a verse or chapter range such as 1:1-2:25 from breaking across lines at its hyphen.
  const whatToRead = (text) => {
    const el = Object.assign(document.createElement('span'), { className: 'what' });
    el.append(...text.split(/([\d:]+-[\d:]+[;,]?)/).map((bit, i) => (i % 2 ? Object.assign(document.createElement('span'), { className: 'range', textContent: bit }) : bit)));
    return el;
  };
  // The year is browsed a month at a time: twelve buttons, then that month's days.
  const monthName = (m) => new Date(2025, m - 1, 1).toLocaleDateString(undefined, { month: 'long' }); // any non-leap year
  const showMonths = () => {
    $('.plan-info .months').hidden = false;
    $('.plan-info .month').hidden = true;
    $('.plan-info .all').scrollTop = 0;
  };
  const showMonth = (m) => {
    $('.plan-info .month h3').textContent = monthName(m);
    $('.plan-info .month ul').replaceChildren(...plan.days.filter((d) => d.month === m).map((d) => {
      const row = document.createElement('li');
      const when = new Date(2025, m - 1, d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      row.append(
        Object.assign(document.createElement('span'), { className: 'when', textContent: when }),
        whatToRead(d.readings.map((r) => r.ref).join('; ')),
      );
      return row;
    }));
    $('.plan-info .months').hidden = true;
    $('.plan-info .month').hidden = false;
    $('.plan-info .all').scrollTop = 0;
  };
  $('.plan-info .months').append(...Array.from({ length: 12 }, (_, i) => Object.assign(document.createElement('button'), { textContent: monthName(i + 1), onclick: () => showMonth(i + 1) })));
  $('.to-months').onclick = showMonths;
  const showPanel = (name) => {
    if (name === 'all') showMonths();
    for (const n of ['about', 'all']) {
      $(`.plan-info .${n}`).hidden = n !== name;
      $(`.show-${n}`).setAttribute('aria-selected', String(n === name));
    }
  };
  $('.show-about').onclick = () => showPanel('about');
  $('.show-all').onclick = () => showPanel('all');
  $('.info').onclick = () => {
    showPanel('about');
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  };
  $('.plan-info .close').onclick = closeInfo;
  // The box fills the dialog, so a click on the dialog itself is a tap on the backdrop.
  dialog.onclick = (e) => { if (e.target === dialog) closeInfo(); };

  function renderHeader() {
    const readings = getReadings(plan, day);
    $('.day-label').textContent = day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('input[type=date]').value = toIso(day);
    $('.today').classList.toggle('is-today', toIso(day) === toIso(new Date()));
    $('.tabs').style.setProperty('--cols', String(readings.length));
    $('.pcr').textContent = plan.copyright;
    $('.tabs').innerHTML = readings.map((r, i) => {
      const label = r.ref.startsWith(r.label) ? '' : `<div class="k">${r.label}</div>`; // skip a label that just repeats the reference
      return `<button class="tab${i === tab ? ' on' : ''}" data-i="${i}"><div class="s">${PHONE_LABELS[r.label] || r.label}</div>${label}<div class="r">${r.ref}</div></button>`;
    }).join('');
    $('.read h2').textContent = readings[tab].ref;
    $('.tr').textContent = TRANSLATIONS[translation].name;
    return readings[tab].ref;
  }

  function renderParts(box, L) {
    box.innerHTML = '';
    L.parts.forEach((p, i) => {
      if (L.parts.length > 1) {
        const h = document.createElement('div');
        h.className = 'part-h';
        h.textContent = p.ref;
        box.append(h);
      }
      const d = document.createElement('div');
      d.className = 'part';
      d.dataset.i = String(i);
      d.innerHTML = p.html;
      box.append(d);
      if (!p.next) return;
      if (p.error) {
        const e = document.createElement('p');
        e.className = 'err';
        e.textContent = p.error;
        const r = document.createElement('button');
        r.className = 'retry';
        r.textContent = 'Retry';
        r.onclick = () => continueReading(i);
        e.append(r);
        box.append(e);
        return;
      }
      const note = document.createElement('div');
      note.className = 'cut';
      note.textContent = `More of ${p.ref} to load.`;
      const b = document.createElement('button');
      b.className = 'cont';
      b.textContent = 'Continue reading';
      b.disabled = Boolean(p.busy);
      b.onclick = () => continueReading(i);
      box.append(note, b);
    });
  }

  // Loads the rest of one part of the open reading and appends it to that part.
  async function continueReading(i) {
    const L = loaded[tab];
    const p = L?.parts[i];
    if (!p || !p.next || p.busy) return;
    p.busy = true;
    p.error = null;
    renderPassage();
    controller?.abort();
    const ctl = (controller = new AbortController());
    const mine = ++seq;
    try {
      const data = await fetchPassage(getReadings(plan, day)[tab].ref, translation, ctl.signal, { part: i, from: p.next });
      if (mine !== seq) { p.busy = false; return; }
      const got = data.parts[0];
      p.html += got.html;
      p.next = got.next;
      if (data.copyright && !L.copyright) L.copyright = data.copyright;
    } catch (e) {
      if (mine !== seq) { p.busy = false; return; }
      p.error = e.message || 'Could not load the rest of this reading.';
    }
    p.busy = false;
    renderPassage();
  }

  function renderPassage() {
    const box = $('.passage');
    const L = loaded[tab];
    $('.pc').textContent = revealed && L ? L.copyright : '';
    if (!revealed) {
      box.innerHTML = '<button class="show">Show verses</button>';
      $('.show').onclick = reveal;
    } else if (L) {
      renderParts(box, L);
    } else if (failure && failure.tab === tab) {
      box.innerHTML = '';
      const p = document.createElement('p');
      p.className = 'err';
      p.textContent = failure.message;
      const b = document.createElement('button');
      b.className = 'retry';
      b.textContent = 'Retry';
      b.onclick = ensureLoaded;
      p.append(b);
      box.append(p);
    } else {
      box.innerHTML = '<p class="err">Loading…</p>';
    }
  }

  // Shows the selected reading: from memory if loaded, otherwise requests it (only once revealed).
  async function ensureLoaded() {
    controller?.abort();
    controller = null;
    const mine = ++seq;
    failure = null;
    for (const L of Object.values(loaded)) for (const p of L.parts) p.busy = false; // aborted above
    renderPassage();
    if (!revealed || loaded[tab]) return;
    const ctl = (controller = new AbortController());
    const t = tab;
    try {
      const data = await fetchPassage(getReadings(plan, day)[t].ref, translation, ctl.signal);
      if (mine !== seq) return;
      loaded[t] = { parts: data.parts.map((p) => ({ ...p })), copyright: data.copyright };
    } catch (e) {
      if (mine !== seq) return;
      failure = { tab: t, message: e.message || 'Could not load this passage.' };
    }
    renderPassage();
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    ensureLoaded();
  }

  const toTop = () => window.scrollTo(0, 0);
  const selectDay = (d) => {
    controller?.abort();
    seq++;
    day = d; tab = 0; revealed = false; loaded = {}; failure = null;
    toTop();
    renderHeader();
    renderPassage();
  };
  const selectTab = (i) => {
    if (!Number.isInteger(i) || i < 0 || i >= getReadings(plan, day).length) return;
    tab = i; toTop(); renderHeader(); ensureLoaded();
  };

  $('select[aria-label=Translation]').onchange = (e) => {
    translation = e.target.value;
    localStorage.setItem('translation', translation);
    loaded = {};
    renderHeader();
    ensureLoaded();
  };
  $('.back').onclick = () => deps.onBack?.();
  $('.prev').onclick = () => selectDay(shiftDay(day, -1));
  $('.next').onclick = () => selectDay(shiftDay(day, 1));
  $('.today').onclick = () => selectDay(new Date());
  // Tapping the input opens the picker on phones; desktop browsers need to be asked.
  $('input[type=date]').onclick = () => { try { $('input[type=date]').showPicker?.(); } catch { /* the input still works by keyboard */ } };
  $('input[type=date]').onchange = (e) => { const d = fromIso(e.target.value); if (d) selectDay(d); };
  $('.tabs').onclick = (e) => { const t = e.target.closest('.tab'); if (t) selectTab(+t.dataset.i); };

  renderHeader();
  renderPassage();
  // Leaving the screen: drop any request still in flight.
  const destroy = () => { controller?.abort(); seq++; };
  return { selectDay, selectTab, destroy };
}

// The landing page always comes first. An opened plan is a history entry, so the phone's
// back button returns to the landing page.
export function startApp(root, deps = {}) {
  let reader = null;
  const landingDeps = { fetchPassage: deps.fetchPassage || defaultFetch, seen: new Map() };
  const render = () => {
    reader?.destroy();
    reader = null;
    const plan = getPlan(history.state?.planId);
    if (plan) reader = createApp(root, { ...deps, planId: plan.id, onBack: () => history.back() });
    else renderLanding(root, (planId) => { history.pushState({ planId }, ''); render(); }, landingDeps);
    window.scrollTo(0, 0);
  };
  // A landing page left open overnight should show the new day's verse.
  const wake = () => { if (!reader && document.visibilityState !== 'hidden') render(); };
  window.addEventListener('popstate', render);
  document.addEventListener('visibilitychange', wake);
  history.replaceState(null, ''); // a reload starts on the landing page too
  render();
  return {
    stop: () => {
      reader?.destroy();
      window.removeEventListener('popstate', render);
      document.removeEventListener('visibilitychange', wake);
    },
  };
}

if (typeof document !== 'undefined' && document.getElementById('app')) {
  startApp(document.getElementById('app'));
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && import.meta.env?.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}
