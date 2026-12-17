# Daily Bible Reading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A responsive, installable web app that shows the four daily readings of The One Year® Bible Reading Plan in the ESV, with day navigation.

**Architecture:** A static Vite page (vanilla JS, ES modules) renders the approved mockup. A single Vercel serverless function (`/api/passage`) holds the ESV key, fetches one passage from the ESV API and returns HTML plus the copyright notice. Plans are JSON files in `plans/`, read through one small module so more plans can be added as data.

**Tech Stack:** Vite, vanilla JS (no framework), Vitest, Vercel (static hosting + Node serverless function), ESV API v3.

**Spec:** `docs/superpowers/specs/2026-12-16-daily-bible-reading-design.md`. The approved visual reference is `mockup/index.html` (layout, tabs, CSS, responsive breakpoints at 600px and 900px). Plan data already exists at `plans/one-year-bible.json`.

## Global Constraints

- The ESV API key is read only from the environment variable `ESV_API_KEY`, only inside `api/`. It must never appear in any file under `src/`, `public/`, or the built output.
- Fetch only the selected reading's passage, only when it is shown. No prefetching of other days or readings.
- Every page showing ESV text shows the notice "Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Used by permission." and a link to https://www.esv.org.
- The plan's credit line (from the JSON `copyright` field) is shown in the footer.
- ESV limits: 5,000 requests/day, 1,000/hour, 60/minute.
- No "mark as read", no accounts, no other translations, no offline passage text.
- Feb 29 shows Feb 28's readings. Dates use the reader's local time zone.
- Only the Old Testament tab is selected when a day opens. Switching tabs starts the passage at the top; long passages scroll as one page and the tab bar is sticky.
- Plans are data: adding a plan must not require changes to anything except a new file in `plans/` and its registration in `src/plans.js`.

## Review Focus

- Feb 29 and dates near year boundaries (Dec 31, Jan 1) return a valid day, never `undefined`.
- Clearing the date picker (empty value) leaves the current day unchanged instead of showing "Invalid Date".
- Tapping tabs or days quickly: a slow earlier response must never overwrite the passage for the newer selection.
- `/api/passage` with a missing, empty, oversized or unlisted `q` returns 400 and makes no ESV request (protects the daily quota).
- `Genesis 50:1 - Exodus 2:10` (cross-book, spaces around the dash) is normalized to what the ESV API accepts.

---

## File Structure

- `package.json`, `vite.config.js`, `vitest` config inside `vite.config.js` — tooling.
- `index.html`, `src/style.css` — page shell and styles, ported from the mockup.
- `src/plans.js` — registry of plans, `getReadings(plan, date)`.
- `src/dates.js` — date helpers (`planKey`, `shiftDay`, `toIso`, `fromIso`).
- `src/api.js` — `fetchPassage(ref, signal)` calling `/api/passage`.
- `src/main.js` — UI state and rendering.
- `lib/esv.js` — `normalizeRef`, `isAllowedRef`, `buildEsvUrl`. Shared by tests and `api/`.
- `api/passage.js` — the Vercel function.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` — PWA.
- `scripts/check-passage-lengths.js` — one-off check of the open item on passage size.
- `tests/` — Vitest tests mirroring the modules.

---

### Task 1: Project scaffold, dates and plan lookup

**Files:**
- Create: `package.json`, `vite.config.js`, `src/dates.js`, `src/plans.js`, `tests/dates.test.js`, `tests/plans.test.js`, `.gitignore` (node_modules, dist, .vercel, .env*)

**Interfaces:**
- Produces:
  - `planKey(date: Date): { month: number, day: number }` — Feb 29 maps to `{2, 28}`.
  - `shiftDay(date: Date, n: number): Date` — local-time day arithmetic, returns a new Date at local midnight.
  - `toIso(date: Date): string` (`YYYY-MM-DD`, local) and `fromIso(s: string): Date | null` (null for empty/invalid).
  - `plans: Array<{ id, name, copyright, days }>` and `getReadings(plan, date: Date): Array<{ label: string, ref: string }>` (always 4 entries for the One Year plan).

- [ ] **Step 1: Initialize tooling.** `npm init`, add dev dependencies `vite` and `vitest`, scripts `dev`, `build`, `test`. Set `test.environment` to `jsdom` in `vite.config.js` (add `jsdom`).
- [ ] **Step 2: Write failing tests** in `tests/dates.test.js`: `planKey(new Date(2024,1,29))` equals `{month:2, day:28}`; `planKey(new Date(2025,11,31))` equals `{12,31}`; `shiftDay(new Date(2025,11,31), 1)` is Jan 1 2026; `fromIso("")` is `null`; `fromIso("2026-03-05")` is local March 5. In `tests/plans.test.js`: for every date of 2024 (a leap year) `getReadings(plan, d)` returns 4 readings with non-empty `ref`; Jan 1 first reading is `Genesis 1:1-2:25`; Dec 31 last reading is `Proverbs 31:25-31`.
- [ ] **Step 3: Run `npm test`.** Expected: FAIL (modules missing).
- [ ] **Step 4: Implement `src/dates.js` and `src/plans.js`** per the interfaces. `src/plans.js` imports `../plans/one-year-bible.json` and exports it in the `plans` array; `getReadings` indexes days by `month`/`day` using `planKey`.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** — `git add . && git commit -m "feat: dates and plan lookup"`.

---

### Task 2: ESV helpers and the passage function

**Files:**
- Create: `lib/esv.js`, `api/passage.js`, `tests/esv.test.js`, `tests/passage-api.test.js`

**Interfaces:**
- Consumes: `plans/one-year-bible.json` (for the allow-list).
- Produces:
  - `normalizeRef(ref: string): string` — trims, collapses whitespace, removes spaces around a range dash (`Genesis 50:1 - Exodus 2:10` → `Genesis 50:1-Exodus 2:10`).
  - `isAllowedRef(ref: string): boolean` — true only if the normalized ref equals the normalized form of some ref in any file in `plans/`. Reject anything over 100 characters first.
  - `buildEsvUrl(ref: string): string` — `https://api.esv.org/v3/passage/html/` with query `q=<ref>` and options: `include-passage-references=false`, `include-footnotes=false`, `include-audio-link=false`, `include-short-copyright=false`, `include-headings=true`, `include-verse-numbers=true`.
  - `default export handler(req, res)` in `api/passage.js`: `GET /api/passage?q=<ref>` → 200 `{ ref: string, html: string, copyright: "Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Used by permission." }`.
  - Errors: 400 `{ error }` for a missing/invalid/unlisted `q` (no ESV call made); 500 `{ error }` if `ESV_API_KEY` is unset (no ESV call made); 503 `{ error }` if the ESV API returns 429 or any non-2xx or the fetch throws. The key is sent as header `Authorization: Token <key>`.
  - Success responses set `Cache-Control: public, s-maxage=3600, stale-while-revalidate=600` (short-lived; see spec Open items).

- [ ] **Step 1: Write failing tests.** `tests/esv.test.js`: `normalizeRef("Genesis 50:1 - Exodus 2:10")` is `"Genesis 50:1-Exodus 2:10"`; `isAllowedRef("Genesis 1:1-2:25")` true; `isAllowedRef("Genesis 50:1 - Exodus 2:10")` true; `isAllowedRef("Revelation 99:1")` false; `isAllowedRef("a".repeat(500))` false; `buildEsvUrl` output contains `include-footnotes=false` and an encoded `q`. `tests/passage-api.test.js` (mock global `fetch`, set/unset `process.env.ESV_API_KEY`): missing `q` → 400 and fetch not called; unlisted ref → 400 and fetch not called; no key → 500 and fetch not called; fetch returns 429 → 503; fetch rejects → 503; happy path → 200 with `html` taken from the ESV response's first `passages` entry, and the Authorization header equal to `Token test-key`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `lib/esv.js` and `api/passage.js`** per the interfaces. Build the allow-list once at module load from `plans/*.json`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: ESV passage function"` (add new files first).

---

### Task 3: The UI

**Files:**
- Create: `index.html`, `src/style.css`, `src/api.js`, `src/main.js`, `tests/main.test.js`
- Reference: `mockup/index.html` for markup, CSS and breakpoints. Port it; do not redesign.

**Interfaces:**
- Consumes: `planKey`, `shiftDay`, `toIso`, `fromIso`, `getReadings`, `plans`.
- Produces:
  - `fetchPassage(ref: string, signal?: AbortSignal): Promise<{ ref, html, copyright }>` in `src/api.js`; throws `Error` with a user-readable message on non-2xx.
  - `createApp(root: HTMLElement, deps?: { fetchPassage }): { selectDay(date: Date): void, selectTab(i: number): void }` in `src/main.js`, so tests can inject a fake fetch. `main.js` also bootstraps `createApp` on `#app` when loaded in the browser.

Behavior (all from the spec): opens on today, tab 0 selected; Prev/Next, date picker and Today; the date picker's empty value is ignored; four tabs show label + reference (compact labels OT/NT/Psalm/Proverbs on phones, via the mockup's CSS); the passage area shows a loading state, then the returned HTML; on failure shows a message and a Retry button; footer shows the ESV notice with an esv.org link and the plan copyright. Plan and translation selects show the One Year plan and ESV only; other plan names appear disabled as in the mockup.

- [ ] **Step 1: Write failing tests** in `tests/main.test.js` using jsdom and an injected `fetchPassage` stub: opening shows 4 tabs and requests only the first tab's ref; `selectTab(2)` requests only that ref; `selectDay` to Feb 29 2024 shows Feb 28's references; an injected failing fetch shows a Retry button and clicking it requests again; when two selections are made in a row and the first request resolves *after* the second, the displayed passage is the second's (stale response ignored and the first request aborted); the footer contains the ESV notice and an `a[href="https://www.esv.org"]`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement the UI.** Use an `AbortController` per request and a request counter to ignore stale responses. Render the passage with `innerHTML` (the HTML comes from our own function wrapping Crossway's response).
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Manual check.** Run `npx vercel dev` (so `/api/passage` works) with `ESV_API_KEY` in `.env.local`; open on a desktop-width and a ≤600px-wide window. Confirm: tabs pinned while scrolling, compact tabs on phone width, dark mode follows the system setting, Feb 28/Mar 1 navigation works.
- [ ] **Step 6: Commit** — `git add . && git commit -m "feat: reading UI"`.

---

### Task 4: Installable app (PWA) and deployment

**Files:**
- Create: `public/manifest.webmanifest`, `public/sw.js`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `vercel.json` (only if needed), `README.md`
- Modify: `index.html` (manifest link, service worker registration in `src/main.js`)

**Interfaces:**
- Produces: a service worker that caches only the app shell (HTML, JS, CSS, icons). It must never cache `/api/` requests or any passage text (ESV storage terms unresolved).

- [ ] **Step 1: Write the manifest** (name "Daily Bible Reading", `display: standalone`, theme/background colors from the mockup's `--accent` and `--bg`) and generate simple icons (a book glyph on the accent color).
- [ ] **Step 2: Write a failing test** in `tests/sw.test.js` that loads `public/sw.js` as text and asserts it contains no caching of paths beginning with `/api/` (the fetch handler returns early for them).
- [ ] **Step 3: Implement `public/sw.js`**, register it from `src/main.js` on `load`, and run `npm test`. Expected: PASS.
- [ ] **Step 4: Write `README.md`**: how to get an ESV API key, set `ESV_API_KEY` in Vercel (Project → Settings → Environment Variables, and `.env.local` for `vercel dev`), run locally, and deploy.
- [ ] **Step 5: Deploy.** `npx vercel` to a preview, then `npx vercel --prod` once the preview works. On a phone, open the URL and use "Add to Home Screen"; confirm it opens standalone and shows today's readings.
- [ ] **Step 6: Commit** — `git add . && git commit -m "feat: PWA and deploy docs"`.

---

### Task 5: Check the open item on passage length

**Files:**
- Create: `scripts/check-passage-lengths.js`

- [ ] **Step 1: Write the script.** It reads every Old Testament and New Testament reference (730) from the plan and requests each from the ESV API directly with `ESV_API_KEY`, one per second (under the 60/minute limit and the 1,000/hour limit). For each response it checks the returned HTML includes the verse number of the reference's final verse (verse-number elements carry an id encoding the verse; inspect one real response first and match on that). It prints every reference whose final verse is missing, plus the longest passage seen.
- [ ] **Step 2: Run it once** (`node scripts/check-passage-lengths.js`, about 12 minutes). Expected: no references flagged. If any are, report them to the reader; the fix is a design change (split the request in `api/passage.js`) and needs their decision before implementing. Psalms and Proverbs are short and are skipped.
- [ ] **Step 3: Record the result** in `README.md` under "Known limits" (what was checked, the date, the outcome) and commit — `git add . && git commit -m "chore: verify passage lengths"`.
