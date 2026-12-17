import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createApp } from '../src/main.js';
import { plans, getReadings } from '../src/plans.js';

const plan = plans[0];
const ok = (ref) => ({ ref, html: `<p>text of ${ref}</p>`, copyright: 'Passage copyright text' });
let root;
beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="root"></div>'; root = document.getElementById('root'); });
const tick = () => new Promise((r) => setTimeout(r, 0));
const deferred = () => { let resolve, reject; const p = new Promise((a, b) => { resolve = a; reject = b; }); return { p, resolve, reject }; };

describe('createApp', () => {
  it('opens on today with 4 tabs and requests only the first reading', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    await tick();
    expect(root.querySelectorAll('.tab')).toHaveLength(4);
    expect(fetchPassage).toHaveBeenCalledTimes(1);
    expect(fetchPassage.mock.calls[0][0]).toBe(getReadings(plan, new Date())[0].ref);
    expect(root.querySelector('.tab.on')).toBe(root.querySelectorAll('.tab')[0]);
  });

  it('selectTab requests only that reading', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    const app = createApp(root, { fetchPassage });
    await tick();
    app.selectTab(2);
    await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(2);
    expect(fetchPassage.mock.calls[1][0]).toBe(getReadings(plan, new Date())[2].ref);
    expect(root.querySelector('.passage').innerHTML).toContain('text of');
  });

  it('shows Feb 28 readings on Feb 29', async () => {
    const app = createApp(root, { fetchPassage: async (r) => ok(r) });
    app.selectDay(new Date(2024, 1, 29));
    await tick();
    const refs = [...root.querySelectorAll('.tab .r')].map((e) => e.textContent);
    expect(refs).toEqual(getReadings(plan, new Date(2025, 1, 28)).map((r) => r.ref));
  });

  it('shows an error with Retry that requests again', async () => {
    const fetchPassage = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(ok('x'));
    createApp(root, { fetchPassage });
    await tick();
    expect(root.querySelector('.passage').textContent).toContain('boom');
    root.querySelector('.retry').click();
    await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(2);
    expect(root.querySelector('.retry')).toBeNull();
  });

  it('ignores a stale response and aborts the superseded request', async () => {
    const d = [deferred(), deferred(), deferred()];
    const signals = [];
    let i = 0;
    const fetchPassage = vi.fn((ref, tr, signal) => { signals.push(signal); return d[i++].p; });
    const app = createApp(root, { fetchPassage });
    app.selectTab(1);
    app.selectTab(2);
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(true);
    d[2].resolve({ ref: 'c', html: '<p>third</p>', copyright: 'c' });
    await tick();
    d[0].resolve({ ref: 'a', html: '<p>first</p>', copyright: 'c' });
    d[1].resolve({ ref: 'b', html: '<p>second</p>', copyright: 'c' });
    await tick();
    expect(root.querySelector('.passage').textContent).toContain('third');
    expect(root.querySelector('.passage').textContent).not.toContain('first');
  });

  it('scrolls to the top when switching tab or day', async () => {
    const spy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const app = createApp(root, { fetchPassage: async (r) => ok(r) });
    app.selectTab(1);
    app.selectDay(new Date(2025, 5, 1));
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it('highlights the Today button only when viewing today', async () => {
    const app = createApp(root, { fetchPassage: async (r) => ok(r) });
    const btn = root.querySelector('.today');
    expect(btn.classList.contains('is-today')).toBe(true);
    app.selectDay(new Date(2020, 0, 1));
    expect(btn.classList.contains('is-today')).toBe(false);
    btn.click();
    expect(btn.classList.contains('is-today')).toBe(true);
  });

  describe('text size', () => {
    const scale = () => root.querySelector('.read').style.getPropertyValue('--scale');
    const click = (sel) => root.querySelector(sel).click();

    it('puts minus and plus just before the translation dropdown, starting at normal size', () => {
      createApp(root, { fetchPassage: async (r) => ok(r) });
      const tools = root.querySelector('.tools');
      expect([...tools.children].map((e) => e.className || e.tagName)).toEqual(['size-down', 'size-up', 'SELECT']);
      expect(scale()).toBe('1');
    });

    it('plus enlarges and minus shrinks, and the choice is remembered', () => {
      createApp(root, { fetchPassage: async (r) => ok(r) });
      click('.size-up');
      expect(+scale()).toBeGreaterThan(1);
      const bigger = scale();
      expect(localStorage.getItem('textScale')).toBe(bigger);
      click('.size-down'); click('.size-down');
      expect(+scale()).toBeLessThan(1);
      createApp(root, { fetchPassage: async (r) => ok(r) });
      expect(scale()).toBe(localStorage.getItem('textScale'));
    });

    it('stops at the smallest and largest sizes by disabling the button', () => {
      createApp(root, { fetchPassage: async (r) => ok(r) });
      for (let i = 0; i < 20; i++) click('.size-up');
      expect(root.querySelector('.size-up').disabled).toBe(true);
      const max = scale();
      click('.size-up');
      expect(scale()).toBe(max);
      for (let i = 0; i < 20; i++) click('.size-down');
      expect(root.querySelector('.size-down').disabled).toBe(true);
      expect(root.querySelector('.size-up').disabled).toBe(false);
    });

    it('ignores a bad remembered value', () => {
      localStorage.setItem('textScale', 'banana');
      createApp(root, { fetchPassage: async (r) => ok(r) });
      expect(scale()).toBe('1');
    });

    it('does not refetch the passage', async () => {
      const fetchPassage = vi.fn(async (r) => ok(r));
      createApp(root, { fetchPassage });
      await tick();
      click('.size-up');
      expect(fetchPassage).toHaveBeenCalledTimes(1);
    });
  });

  it('ignores an empty date picker value', async () => {
    createApp(root, { fetchPassage: async (r) => ok(r) });
    await tick();
    const before = root.querySelector('h1').textContent;
    const pick = root.querySelector('input[type=date]');
    pick.value = '';
    pick.dispatchEvent(new Event('change'));
    expect(root.querySelector('h1').textContent).toBe(before);
  });

  it('defaults to NIV and offers only NIV and NLT', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    await tick();
    const sel = root.querySelector('select[aria-label=Translation]');
    expect([...sel.options].map((o) => o.value)).toEqual(['niv', 'nlt']);
    expect(sel.value).toBe('niv');
    expect(fetchPassage.mock.calls[0][1]).toBe('niv');
  });

  it('switching translation refetches the same reading, aborts the old request and remembers the choice', async () => {
    const signals = [];
    const fetchPassage = vi.fn((ref, tr, signal) => { signals.push(signal); return new Promise(() => {}); });
    createApp(root, { fetchPassage });
    const sel = root.querySelector('select[aria-label=Translation]');
    sel.value = 'nlt';
    sel.dispatchEvent(new Event('change'));
    expect(signals[0].aborted).toBe(true);
    expect(fetchPassage.mock.calls[1][0]).toBe(fetchPassage.mock.calls[0][0]);
    expect(fetchPassage.mock.calls[1][1]).toBe('nlt');
    expect(localStorage.getItem('translation')).toBe('nlt');
  });

  it('starts on the remembered translation, ignoring unknown values', async () => {
    localStorage.setItem('translation', 'nlt');
    const f1 = vi.fn(async (r) => ok(r));
    createApp(root, { fetchPassage: f1 });
    expect(f1.mock.calls[0][1]).toBe('nlt');
    localStorage.setItem('translation', 'esv');
    const f2 = vi.fn(async (r) => ok(r));
    createApp(root, { fetchPassage: f2 });
    expect(f2.mock.calls[0][1]).toBe('niv');
  });

  it('footer shows the copyright returned with the passage and the plan credit', async () => {
    createApp(root, { fetchPassage: async (r) => ok(r) });
    await tick();
    expect(root.querySelector('.cr').textContent).toContain('Passage copyright text');
    expect(root.querySelector('.cr').textContent).toContain('Tyndale House');
    expect(root.querySelector('.cr').textContent).not.toContain('ESV');
  });
});
