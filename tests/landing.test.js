import { describe, it, expect, vi, beforeEach } from 'vitest';
import { startApp } from '../src/main.js';
import { plans } from '../src/plans.js';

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
  it('shows today and one button per plan, with no request', () => {
    const fetchPassage = vi.fn();
    start({ fetchPassage });
    const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    expect(q('.landing h1').textContent).toBe(today);
    expect(plansButtons().map((b) => b.textContent)).toEqual(plans.map((p) => p.name));
    expect(q('.tabs')).toBeNull();
    expect(fetchPassage).not.toHaveBeenCalled();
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
    start({ fetchPassage: (r, t, signal) => { signals.push(signal); return new Promise(() => {}); } });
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

  it('updates the date when the app comes back on a later day', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 23, 0));
      start();
      vi.setSystemTime(new Date(2026, 0, 2, 7, 0));
      document.dispatchEvent(new Event('visibilitychange'));
      expect(q('.landing h1').textContent).toContain('2');
      expect(q('.landing h1').textContent).toBe(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));
    } finally {
      vi.useRealTimers();
    }
  });
});
