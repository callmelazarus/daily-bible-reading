import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createApp } from '../src/main.js';
import { plans, getReadings } from '../src/plans.js';

const plan = plans[0];
const ok = (ref) => ({ ref, html: `<p>text of ${ref}</p>`, copyright: 'c' });
let root;
beforeEach(() => { document.body.innerHTML = '<div id="root"></div>'; root = document.getElementById('root'); });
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
    const fetchPassage = vi.fn((ref, signal) => { signals.push(signal); return d[i++].p; });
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

  it('ignores an empty date picker value', async () => {
    createApp(root, { fetchPassage: async (r) => ok(r) });
    await tick();
    const before = root.querySelector('h1').textContent;
    const pick = root.querySelector('input[type=date]');
    pick.value = '';
    pick.dispatchEvent(new Event('change'));
    expect(root.querySelector('h1').textContent).toBe(before);
  });

  it('footer has the ESV notice, esv.org link and plan credit', async () => {
    createApp(root, { fetchPassage: async (r) => ok(r) });
    expect(root.querySelector('.cr').textContent).toContain('Scripture quotations are from the ESV® Bible');
    expect(root.querySelector('.cr a[href="https://www.esv.org"]')).not.toBeNull();
    expect(root.querySelector('.cr').textContent).toContain('Tyndale House');
  });
});
