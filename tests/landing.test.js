import { describe, it, expect, vi, beforeEach } from 'vitest';
import { startApp } from '../src/main.js';
import { plans } from '../src/plans.js';
import { verseFor } from '../src/verses.js';

const CHRONO = 'chronological-bible-in-a-year';
let root;
let win;
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '');
  document.body.innerHTML = '<div id="root"></div>';
  root = document.getElementById('root');
});
const q = (s) => root.querySelector(s);
const plansButtons = () => [...root.querySelectorAll('.pick-plan')];
const openPlan = (id) => q(`.pick-plan[data-id="${id}"]`).click();
const goBack = () => new Promise((resolve) => {
  window.addEventListener('popstate', () => resolve(), { once: true });
  q('.back').click();
});
const start = (deps = {}) => { win?.stop(); win = startApp(root, deps); return win; };

describe('landing page', () => {
  it('shows the app title and one button per plan', () => {
    const fetchPassage = vi.fn(() => new Promise(() => {}));
    start({ fetchPassage });
    expect(q('.landing h1').textContent).toBe('My Daily Bread');
    expect(plansButtons().map((b) => b.textContent)).toEqual(plans.map((p) => p.name));
    expect(q('.tabs')).toBeNull();
  });

  it('is shown on every start, even after a plan was opened before', () => {
    start();
    openPlan(CHRONO);
    start();
    expect(q('.landing')).not.toBeNull();
  });

  it('opens the chosen plan on the reading screen', () => {
    start();
    openPlan(CHRONO);
    expect(q('.landing')).toBeNull();
    expect(q('.cr').textContent).toContain('Back to the Bible');
    expect(q('select[aria-label=Plan]')).toBeNull();
    expect(q('.back').textContent).toBe('‹ Plans');
  });

  it('‹ Plans returns to the landing page and aborts any request', async () => {
    const signals = [];
    start({ fetchPassage: (r, t, signal) => { if (signal) signals.push(signal); return new Promise(() => {}); } });
    openPlan(CHRONO);
    q('.show').click();
    await goBack();
    expect(q('.landing')).not.toBeNull();
    expect(signals[0].aborted).toBe(true);
  });

  it('the browser Forward button reopens the plan', async () => {
    start();
    openPlan(CHRONO);
    await goBack();
    await new Promise((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true });
      history.forward();
    });
    expect(q('.cr').textContent).toContain('Back to the Bible');
  });

  it('redraws when the app comes back, so the verse follows the day', () => {
    start({ fetchPassage: () => new Promise(() => {}) });
    const before = q('.landing');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(q('.landing')).not.toBe(before);
  });
});

describe('verse of the day', () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const ok = async (ref) => ({ ref, copyright: 'Verse copyright', parts: [{ ref, html: '<p><span class="v">1</span>Therefore</p>', next: null }] });

  it('shows the verse above the plans, with its reference, translation and copyright', async () => {
    const fetchPassage = vi.fn(ok);
    start({ fetchPassage });
    await tick();
    expect(fetchPassage.mock.calls[0].slice(0, 2)).toEqual([verseFor(new Date()), 'niv']);
    expect(q('.votd-text').textContent).toContain('Therefore');
    expect(q('.votd-ref').textContent).toBe(`${verseFor(new Date())} · NIV`);
    expect(q('.votd-cr').textContent).toBe('Verse copyright');
    expect(q('.landing').lastElementChild).toBe(q('.votd-cr')); // at the very bottom
    expect(q('.votd').compareDocumentPosition(q('.pick-plan')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses the saved translation', () => {
    localStorage.setItem('translation', 'nlt');
    const fetchPassage = vi.fn(ok);
    start({ fetchPassage });
    expect(fetchPassage.mock.calls[0][1]).toBe('nlt');
  });

  it('requests the verse once, however often the landing page is shown', async () => {
    const fetchPassage = vi.fn(ok);
    start({ fetchPassage });
    await tick();
    openPlan(CHRONO);
    await goBack();
    await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
    expect(q('.votd-text').textContent).toContain('Therefore');
  });

  it('stays hidden if the verse cannot be loaded, and tries again next time', async () => {
    const fetchPassage = vi.fn(async () => { throw new Error('down'); });
    start({ fetchPassage });
    await tick();
    expect(q('.votd').hidden).toBe(true);
    expect(plansButtons()).toHaveLength(plans.length);
    openPlan(CHRONO);
    await goBack();
    expect(fetchPassage).toHaveBeenCalledTimes(2);
  });
});
