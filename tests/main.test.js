import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createApp } from '../src/main.js';
import { plans, getReadings } from '../src/plans.js';

const plan = plans[0];
const ok = (ref) => ({ ref, translation: 'niv', copyright: 'Passage copyright text', parts: [{ ref, html: `<p>text of ${ref}</p>`, next: null }] });
const show = () => root.querySelector('.show').click();
let root;
beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="root"></div>'; root = document.getElementById('root'); });
const tick = () => new Promise((r) => setTimeout(r, 0));
const deferred = () => { let resolve, reject; const p = new Promise((a, b) => { resolve = a; reject = b; }); return { p, resolve, reject }; };

describe('createApp', () => {
  it('opens on today with 4 tabs, the first reference and a Show verses button, and makes no request', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    await tick();
    expect(root.querySelectorAll('.tab')).toHaveLength(4);
    expect(root.querySelector('.tab.on')).toBe(root.querySelectorAll('.tab')[0]);
    expect(root.querySelector('.read h2').textContent).toBe(getReadings(plan, new Date())[0].ref);
    expect(root.querySelector('.show')).not.toBeNull();
    expect(fetchPassage).not.toHaveBeenCalled();
  });

  it('Show verses requests only the selected reading, once even if clicked twice', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    const btn = root.querySelector('.show');
    btn.click(); btn.click();
    await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
    expect(fetchPassage.mock.calls[0][0]).toBe(getReadings(plan, new Date())[0].ref);
    expect(root.querySelector('.show')).toBeNull();
    expect(root.querySelector('.passage').textContent).toContain('text of');
  });

  it('after revealing, a new tab loads once and a loaded tab shows from memory', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    const app = createApp(root, { fetchPassage });
    show(); await tick();
    app.selectTab(2); await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(2);
    expect(fetchPassage.mock.calls[1][0]).toBe(getReadings(plan, new Date())[2].ref);
    app.selectTab(0); await tick();
    app.selectTab(2); await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(2);
    expect(root.querySelector('.passage').textContent).toContain(getReadings(plan, new Date())[2].ref);
  });

  it('selecting a tab before revealing only changes the heading', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    const app = createApp(root, { fetchPassage });
    app.selectTab(3);
    expect(root.querySelector('.read h2').textContent).toBe(getReadings(plan, new Date())[3].ref);
    expect(root.querySelector('.show')).not.toBeNull();
    expect(fetchPassage).not.toHaveBeenCalled();
  });

  it('changing day hides the verses again, aborts any request and makes no request', async () => {
    const signals = [];
    const fetchPassage = vi.fn((ref, tr, signal) => { signals.push(signal); return new Promise(() => {}); });
    const app = createApp(root, { fetchPassage });
    show();
    app.selectDay(new Date(2025, 5, 1));
    expect(signals[0].aborted).toBe(true);
    expect(root.querySelector('.show')).not.toBeNull();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
    root.querySelector('.next').click();
    root.querySelector('.prev').click();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
  });

  it('Prev, Next, Today and the picker all leave verses hidden with no request', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    show(); await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
    for (const sel of ['.prev', '.next', '.today']) {
      root.querySelector(sel).click();
      expect(root.querySelector('.show')).not.toBeNull();
    }
    const pick = root.querySelector('input[type=date]');
    pick.value = '2025-03-01'; pick.dispatchEvent(new Event('change'));
    expect(root.querySelector('.show')).not.toBeNull();
    expect(fetchPassage).toHaveBeenCalledTimes(1);
  });

  it('shows Feb 28 readings on Feb 29', async () => {
    const app = createApp(root, { fetchPassage: async (r) => ok(r) });
    app.selectDay(new Date(2024, 1, 29));
    const refs = [...root.querySelectorAll('.tab .r')].map((e) => e.textContent);
    expect(refs).toEqual(getReadings(plan, new Date(2025, 1, 28)).map((r) => r.ref));
  });

  it('shows an error with Retry that requests again', async () => {
    const fetchPassage = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(ok('x'));
    createApp(root, { fetchPassage });
    show(); await tick();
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
    show();
    app.selectTab(1);
    app.selectTab(2);
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(true);
    d[2].resolve(ok('third'));
    await tick();
    d[0].resolve(ok('first'));
    d[1].resolve(ok('second'));
    await tick();
    expect(root.querySelector('.passage').textContent).toContain('third');
    expect(root.querySelector('.passage').textContent).not.toContain('first');
  });

  it('shows part headings when a reading has several parts', async () => {
    const fetchPassage = vi.fn(async () => ({
      ref: 'x', translation: 'niv', copyright: 'c',
      parts: [{ ref: 'Psalm 7', html: '<p>a</p>', next: null }, { ref: 'Psalm 27', html: '<p>b</p>', next: null }],
    }));
    createApp(root, { fetchPassage });
    show(); await tick();
    expect([...root.querySelectorAll('.part-h')].map((e) => e.textContent)).toEqual(['Psalm 7', 'Psalm 27']);
    expect(root.querySelector('.passage').textContent).toContain('a');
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
      expect([...tools.children].map((e) => e.className || e.tagName)).toEqual(['info', 'size-down', 'size-up', 'SELECT']);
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
      show(); await tick();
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
    const sel = root.querySelector('select[aria-label=Translation]');
    expect([...sel.options].map((o) => o.value)).toEqual(['niv', 'nlt']);
    expect(sel.value).toBe('niv');
    show(); await tick();
    expect(fetchPassage.mock.calls[0][1]).toBe('niv');
  });

  it('changing translation before revealing makes no request and remembers the choice', async () => {
    const fetchPassage = vi.fn(async (ref) => ok(ref));
    createApp(root, { fetchPassage });
    const sel = root.querySelector('select[aria-label=Translation]');
    sel.value = 'nlt';
    sel.dispatchEvent(new Event('change'));
    expect(fetchPassage).not.toHaveBeenCalled();
    expect(localStorage.getItem('translation')).toBe('nlt');
    expect(root.querySelector('.tr').textContent).toBe('New Living Translation');
  });

  it('changing translation after revealing reloads the open reading and forgets the other loaded ones', async () => {
    const signals = [];
    const fetchPassage = vi.fn((ref, tr, signal) => { signals.push(signal); return Promise.resolve(ok(ref)); });
    const app = createApp(root, { fetchPassage });
    show(); await tick();
    app.selectTab(1); await tick();
    const sel = root.querySelector('select[aria-label=Translation]');
    sel.value = 'nlt';
    sel.dispatchEvent(new Event('change'));
    await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(3);
    expect(fetchPassage.mock.calls[2][0]).toBe(fetchPassage.mock.calls[1][0]);
    expect(fetchPassage.mock.calls[2][1]).toBe('nlt');
    app.selectTab(0); await tick();
    expect(fetchPassage).toHaveBeenCalledTimes(4);
    expect(fetchPassage.mock.calls[3][1]).toBe('nlt');
  });

  it('starts on the remembered translation, ignoring unknown values', async () => {
    localStorage.setItem('translation', 'nlt');
    const f1 = vi.fn(async (r) => ok(r));
    createApp(root, { fetchPassage: f1 });
    show();
    expect(f1.mock.calls[0][1]).toBe('nlt');
    localStorage.setItem('translation', 'esv');
    const f2 = vi.fn(async (r) => ok(r));
    createApp(root, { fetchPassage: f2 });
    show();
    expect(f2.mock.calls[0][1]).toBe('niv');
  });

  it('footer shows the copyright returned with the passage and the plan credit', async () => {
    createApp(root, { fetchPassage: async (r) => ok(r) });
    expect(root.querySelector('.cr').textContent).not.toContain('Passage copyright text');
    show(); await tick();
    expect(root.querySelector('.cr').textContent).toContain('Passage copyright text');
    expect(root.querySelector('.cr').textContent).toContain('Tyndale House');
    expect(root.querySelector('.cr').textContent).not.toContain('ESV');
  });

  describe('Continue reading', () => {
    const cut = (next = 'GEN.8.17', extra = []) => ({
      ref: 'x', translation: 'niv', copyright: 'c',
      parts: [{ ref: 'Genesis 1-8', html: '<p>first chunk</p>', next }, ...extra],
    });
    const more = (html, next = null) => ({ ref: 'x', translation: 'niv', copyright: '', parts: [{ ref: 'Genesis 1-8', html, next }] });
    const reading = () => getReadings(plan, new Date())[0].ref;

    it('shows a note and a Continue button only when a part has more to load', async () => {
      createApp(root, { fetchPassage: async () => cut() });
      show(); await tick();
      expect(root.querySelector('.cont').textContent).toBe('Continue reading');
      expect(root.querySelector('.cut').textContent).toContain('Genesis 1-8');
      root.innerHTML = '';
      createApp(root, { fetchPassage: async () => cut(null) });
      show(); await tick();
      expect(root.querySelector('.cont')).toBeNull();
    });

    it('requests the rest of that part, appends it, and removes the button when done', async () => {
      const fetchPassage = vi.fn()
        .mockResolvedValueOnce(cut())
        .mockResolvedValueOnce(more('<p>second chunk</p>'));
      createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click(); await tick();
      expect(fetchPassage).toHaveBeenCalledTimes(2);
      expect(fetchPassage.mock.calls[1][0]).toBe(reading());
      expect(fetchPassage.mock.calls[1][1]).toBe('niv');
      expect(fetchPassage.mock.calls[1][3]).toEqual({ part: 0, from: 'GEN.8.17' });
      const text = root.querySelector('.passage').textContent;
      expect(text.indexOf('first chunk')).toBeGreaterThan(-1);
      expect(text.indexOf('second chunk')).toBeGreaterThan(text.indexOf('first chunk'));
      expect(root.querySelector('.cont')).toBeNull();
    });

    it('keeps the button when the next chunk is also cut off', async () => {
      const fetchPassage = vi.fn().mockResolvedValueOnce(cut()).mockResolvedValueOnce(more('<p>b</p>', 'GEN.9.5'));
      createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click(); await tick();
      expect(root.querySelector('.cont')).not.toBeNull();
      root.querySelector('.cont').click(); await tick();
      expect(fetchPassage.mock.calls[2][3]).toEqual({ part: 0, from: 'GEN.9.5' });
    });

    it('in a multi-part reading only the cut part has a button and it targets that part', async () => {
      const parts = [
        { ref: 'Psalm 7', html: '<p>a</p>', next: null },
        { ref: 'Psalm 27', html: '<p>b</p>', next: 'PSA.27.9' },
        { ref: 'Psalm 31', html: '<p>c</p>', next: null },
      ];
      const fetchPassage = vi.fn().mockResolvedValueOnce({ ref: 'x', translation: 'niv', copyright: 'c', parts })
        .mockResolvedValueOnce({ ref: 'x', translation: 'niv', copyright: '', parts: [{ ref: 'Psalm 27', html: '<p>b2</p>', next: null }] });
      createApp(root, { fetchPassage });
      show(); await tick();
      expect(root.querySelectorAll('.cont')).toHaveLength(1);
      root.querySelector('.cont').click(); await tick();
      expect(fetchPassage.mock.calls[1][3]).toEqual({ part: 1, from: 'PSA.27.9' });
      const bodies = [...root.querySelectorAll('.part')].map((e) => e.textContent);
      expect(bodies).toEqual(['a', 'bb2', 'c']);
    });

    it('does not send two requests when clicked twice', async () => {
      const fetchPassage = vi.fn().mockResolvedValueOnce(cut()).mockReturnValue(new Promise(() => {}));
      createApp(root, { fetchPassage });
      show(); await tick();
      const btn = root.querySelector('.cont');
      btn.click(); btn.click();
      expect(fetchPassage).toHaveBeenCalledTimes(2);
      expect(root.querySelector('.cont').disabled).toBe(true);
    });

    it('a failed continuation shows an error with Retry and keeps the loaded text', async () => {
      const fetchPassage = vi.fn().mockResolvedValueOnce(cut()).mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(more('<p>second chunk</p>'));
      createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click(); await tick();
      expect(root.querySelector('.passage').textContent).toContain('first chunk');
      expect(root.querySelector('.passage').textContent).toContain('boom');
      root.querySelector('.retry').click(); await tick();
      expect(root.querySelector('.passage').textContent).toContain('second chunk');
      expect(root.querySelector('.retry')).toBeNull();
    });

    it('changing translation after Continue reloads from the start without the appended text', async () => {
      const fetchPassage = vi.fn()
        .mockResolvedValueOnce(cut())
        .mockResolvedValueOnce(more('<p>second chunk</p>'))
        .mockResolvedValueOnce(cut());
      createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click(); await tick();
      const sel = root.querySelector('select[aria-label=Translation]');
      sel.value = 'nlt'; sel.dispatchEvent(new Event('change')); await tick();
      expect(fetchPassage.mock.calls[2][1]).toBe('nlt');
      expect(fetchPassage.mock.calls[2][3]).toBeUndefined();
      expect(root.querySelector('.passage').textContent).not.toContain('second chunk');
      expect(root.querySelector('.cont')).not.toBeNull();
    });

    it('switching tabs and back keeps the appended text and makes no request', async () => {
      const fetchPassage = vi.fn()
        .mockResolvedValueOnce(cut())
        .mockResolvedValueOnce(more('<p>second chunk</p>'))
        .mockResolvedValue(ok('other'));
      const app = createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click(); await tick();
      app.selectTab(1); await tick();
      app.selectTab(0); await tick();
      expect(fetchPassage).toHaveBeenCalledTimes(3);
      expect(root.querySelector('.passage').textContent).toContain('second chunk');
    });

    it('re-enables the button if a tab switch aborted the request', async () => {
      const fetchPassage = vi.fn().mockResolvedValueOnce(cut()).mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(ok('other'));
      const app = createApp(root, { fetchPassage });
      show(); await tick();
      root.querySelector('.cont').click();
      app.selectTab(1); await tick();
      app.selectTab(0); await tick();
      expect(root.querySelector('.cont').disabled).toBe(false);
    });
  });

  describe('plans and tabs', () => {
    const CHRONO = 'chronological-bible-in-a-year';

    it('shows one tab per reading: 1 on Jan 1, 3 on May 4 of the chronological plan', () => {
      const app = createApp(root, { planId: CHRONO, fetchPassage: async (r) => ok(r) });
      app.selectDay(new Date(2026, 0, 1));
      expect(root.querySelectorAll('.tab')).toHaveLength(1);
      expect(root.querySelector('.tabs').style.getPropertyValue('--cols')).toBe('1');
      app.selectDay(new Date(2026, 4, 4));
      expect(root.querySelectorAll('.tab')).toHaveLength(3);
      expect(root.querySelector('.tabs').style.getPropertyValue('--cols')).toBe('3');
    });

    it('ignores a tab index the day does not have', () => {
      const fetchPassage = vi.fn(async (r) => ok(r));
      const app = createApp(root, { planId: CHRONO, fetchPassage });
      app.selectDay(new Date(2026, 0, 1));
      app.selectTab(2);
      expect(root.querySelector('.tab.on')).toBe(root.querySelector('.tab'));
      expect(root.querySelector('.read h2').textContent).toBe('Genesis 1-3');
    });

    it('tabs show each reading\'s own label, and drop a label that just repeats the reference', () => {
      const app = createApp(root, { fetchPassage: async (r) => ok(r) });
      expect([...root.querySelectorAll('.tab .s')].map((e) => e.textContent)).toEqual(['OT', 'NT', 'Psalm', 'Proverbs']);
      const chrono = createApp(root, { planId: CHRONO, fetchPassage: async (r) => ok(r) });
      chrono.selectDay(new Date(2026, 4, 4));
      expect([...root.querySelectorAll('.tab .s')].map((e) => e.textContent)).toEqual(['2 Samuel', '2 Samuel', '1 Chronicles']);
      expect(root.querySelector('.tab .k')).toBeNull();
    });

    it('shows the selected plan\'s credit and requests its reference', async () => {
      const fetchPassage = vi.fn(async (r) => ok(r));
      const app = createApp(root, { planId: CHRONO, fetchPassage });
      app.selectDay(new Date(2026, 0, 1));
      expect(root.querySelector('.cr').textContent).toContain('Back to the Bible');
      expect(root.querySelector('.cr').textContent).not.toContain('Tyndale');
      show(); await tick();
      expect(fetchPassage.mock.calls[0][0]).toBe('Genesis 1-3');
    });
  });
});

describe('date heading picker', () => {
  const setup = () => {
    const root = document.createElement('div');
    createApp(root, { fetchPassage: async () => ({}) });
    return root;
  };

  it('puts the date picker on the heading, not in the button row', () => {
    const root = setup();
    expect(root.querySelector('h1 input[type=date]')).not.toBeNull();
    expect(root.querySelector('.nav input')).toBeNull();
    expect(root.querySelector('h1 .day-label').textContent).not.toBe('');
  });

  it('opens the picker when the heading is clicked, for desktop browsers', () => {
    const root = setup();
    const input = root.querySelector('h1 input[type=date]');
    let opened = 0;
    input.showPicker = () => { opened++; };
    input.click();
    expect(opened).toBe(1);
  });

  it('ignores a browser that cannot open the picker from script', () => {
    const root = setup();
    const input = root.querySelector('h1 input[type=date]');
    input.showPicker = () => { throw new Error('not allowed'); };
    expect(() => input.onclick()).not.toThrow();
  });
});

describe('plan info', () => {
  const info = () => root.querySelector('.plan-info');

  it('has an info button just before the text size buttons, with the dialog closed', () => {
    createApp(root, { fetchPassage: vi.fn() });
    expect(root.querySelector('.info').nextElementSibling).toBe(root.querySelector('.size-down'));
    expect(info().open).toBe(false);
  });

  it('describes the open plan, then closes again, without any request', () => {
    for (const p of plans) {
      const fetchPassage = vi.fn();
      createApp(root, { fetchPassage, planId: p.id });
      root.querySelector('.info').click();
      expect(info().open).toBe(true);
      expect(info().querySelector('h2').textContent).toBe(p.name);
      expect(p.description.length).toBeGreaterThan(0);
      expect([...info().querySelectorAll('p')].map((e) => e.textContent)).toEqual(p.description);
      info().querySelector('.close').click();
      expect(info().open).toBe(false);
      expect(fetchPassage).not.toHaveBeenCalled();
    }
  });

  it('closes on a tap outside the box but not inside it', () => {
    createApp(root, { fetchPassage: vi.fn() });
    root.querySelector('.info').click();
    info().querySelector('p').click();
    expect(info().open).toBe(true);
    info().click(); // a tap on the backdrop targets the dialog element itself
    expect(info().open).toBe(false);
  });
});

describe('plan source link', () => {
  it('ends each description with a link to the schedule it came from, opening in a new tab', () => {
    for (const p of plans) {
      createApp(root, { fetchPassage: vi.fn(), planId: p.id });
      const a = root.querySelector('.plan-info .source a');
      expect(p.link.url).toMatch(/^https:\/\//);
      expect(a.getAttribute('href')).toBe(p.link.url);
      expect(a.textContent).toBe(p.link.label);
      expect(a.target).toBe('_blank');
      expect(a.rel).toBe('noopener noreferrer');
    }
  });
});

describe('plan info tabs', () => {
  const q = (s) => root.querySelector(`.plan-info ${s}`);
  const open = (planId) => { createApp(root, { fetchPassage: vi.fn(), planId }); root.querySelector('.info').click(); };

  it('opens on About, with the full list hidden', () => {
    open();
    expect(q('.show-about').getAttribute('aria-selected')).toBe('true');
    expect(q('.about').hidden).toBe(false);
    expect(q('.all').hidden).toBe(true);
  });

  const buttons = () => [...q('.months').querySelectorAll('button')];
  const rows = () => [...q('.month').querySelectorAll('li')];
  const date = (m, d) => new Date(2025, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  it('Full plan first shows one button per month and no days', () => {
    open();
    q('.show-all').click();
    expect(q('.show-all').getAttribute('aria-selected')).toBe('true');
    expect(q('.about').hidden).toBe(true);
    expect(q('.all').hidden).toBe(false);
    expect(buttons().map((b) => b.textContent)).toEqual(Array.from({ length: 12 }, (_, i) => new Date(2025, i, 1).toLocaleDateString(undefined, { month: 'long' })));
    expect(q('.months').hidden).toBe(false);
    expect(q('.month').hidden).toBe(true);
    expect(rows()).toHaveLength(0);
  });

  it('a month button lists that month only, for every plan', () => {
    for (const p of plans) {
      open(p.id);
      q('.show-all').click();
      let total = 0;
      for (let m = 1; m <= 12; m++) {
        buttons()[m - 1].click();
        expect(q('.months').hidden).toBe(true);
        expect(q('.month').hidden).toBe(false);
        const days = p.days.filter((d) => d.month === m);
        expect(rows()).toHaveLength(days.length);
        for (const i of [0, days.length - 1]) {
          expect(rows()[i].querySelector('.when').textContent).toBe(date(m, days[i].day));
          expect(rows()[i].querySelector('.what').textContent).toBe(days[i].readings.map((r) => r.ref).join('; '));
        }
        total += rows().length;
        q('.to-months').click();
        expect(q('.months').hidden).toBe(false);
        expect(q('.month').hidden).toBe(true);
      }
      expect(total).toBe(365);
    }
  });

  it('coming back to Full plan, or reopening, starts at the month buttons', () => {
    open();
    q('.show-all').click(); buttons()[2].click();
    q('.show-about').click(); q('.show-all').click();
    expect(q('.months').hidden).toBe(false);
    buttons()[2].click();
    q('.close').click();
    root.querySelector('.info').click();
    expect(q('.about').hidden).toBe(false);
    q('.show-all').click();
    expect(q('.months').hidden).toBe(false);
    expect(buttons()).toHaveLength(12);
  });
});

describe('phone tab labels', () => {
  it('shortens Old and New Testament on the phone label only', () => {
    createApp(root, { fetchPassage: vi.fn(), planId: 'one-year-bible' });
    const texts = (s) => [...root.querySelectorAll(`.tab ${s}`)].map((e) => e.textContent);
    expect(texts('.s')).toEqual(['OT', 'NT', 'Psalm', 'Proverbs']);
    expect(texts('.k').slice(0, 2)).toEqual(['Old Testament', 'New Testament']);
  });
});
