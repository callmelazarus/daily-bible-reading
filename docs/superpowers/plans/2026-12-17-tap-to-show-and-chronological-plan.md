# Tap to Show, Continue, and Chronological Plan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switching days makes no API call (a "Show verses" button loads the selected reading), readings over 200 verses get a "Continue reading" button, and the Chronological Bible-in-a-Year plan becomes selectable.

**Architecture:** `lib/bible.js` converts a plan reference into one or more API.Bible *ranges*. `/api/passage` fetches a reading's ranges one after another, detects the API's silent 200-verse cut-off, and returns each part with a `next` verse when more remains. The client holds reveal state in memory and calls the function only when the reader taps.

**Tech Stack:** Existing: Vite, vanilla JS, Vitest (jsdom), Vercel function, API.Bible.

**Spec:** `docs/superpowers/specs/2026-12-17-tap-to-show-and-chronological-plan-design.md` (read it first). Approved visual reference: `mockup/tap-to-show.html`. Existing code: `lib/bible.js`, `api/passage.js`, `src/{main,api,plans,dates}.js`, `src/style.css`, `tests/`.

## Global Constraints

- **Do not commit or push.** Leave all changes uncommitted; the owner decides when to commit.
- API.Bible limits: 5,000 calls per month; one call = one request regardless of verse count; a passage request returns at most 200 verses and silently drops the rest.
- Truncation signal (verified): the response `data.verseCount` is 200 and `data.id` ends before the requested end. Example: requesting `GEN.1.1-GEN.8.22` returned `id: "GEN.1.1-GEN.8.16"`, `verseCount: 200`.
- Verified API behavior (use these in tests): `PSA.20` and `OBA.1` are valid passage IDs; `GEN.1-GEN.3` resolves to Genesis 1:1–3:24; a range may end at a chapter ID (`GEN.8.17-GEN.9`); a start past the end of a chapter moves to the next chapter (`GEN.8.23-GEN.9` returns starting at `GEN.9.1`).
- API key only from `API_BIBLE_KEY`, only inside `api/`; header `api-key`. Base URL `https://rest.api.bible/v1`.
- Translations stay `niv` (default) and `nlt`; Bible IDs as in `lib/bible.js`.
- `/api/passage` accepts only the query parameters `q`, `t`, `part`, `from`; `q` must equal its normalized form and be in a registered plan; any other parameter, a bad `t`, or `part`/`from` that are not valid → 400 and no API.Bible request.
- Cache header on success stays `public, s-maxage=3600, stale-while-revalidate=600`.
- Opening the app, changing day, using the picker, or Today must make **zero** passage requests.
- No passage text is cached in the browser or service worker.
- Keep the existing quiet visual style; reuse the mockup's classes (`.show`, `.cont`, `.part-h`, `.cut`) in `src/style.css`.
- Plans are data: a plan needs only a JSON file plus registration in `src/plans.js`.
- After the work, update `docs/progress.md` (repo `CLAUDE.md` rule).

## Review Focus

- A list reading (up to 6 parts) where only one part is truncated: Continue must target that part and leave the others alone.
- A cut that lands exactly at a chapter end, and a reading of exactly 200 verses that is actually complete: neither may show an error or a stuck Continue button.
- Double-tapping Show verses, switching tabs or days quickly, or changing plan while a request is in flight: no duplicate calls, no stale text.
- `part`/`from` abuse: only one of the two, a non-integer part, `from` outside the range, or `from` for a different book must return 400 with no upstream call.
- Changing translation after Continue has appended text must reload from the start (not show stale appended text), and switching from a 4-tab day to a 1-tab day (or between plans) must not leave an invalid selected tab.

---

## File Structure

- `lib/bible.js` — modify: replace `toPassageId` with `toRanges`; add `isFromInRange`, `nextVerseId`; keep other exports.
- `src/plans.js` — modify: register the chronological plan; add `getPlan`.
- `api/passage.js` — modify: multi-range, truncation, `part`/`from`, new response shape.
- `src/api.js` — modify: new request/response shape.
- `src/main.js`, `src/style.css` — modify: tap to show, parts, Continue, plan picker, variable tabs.
- `scripts/verify-passages.js` — create: live check using the real key.
- `tests/` — modify/add alongside each module.

---

### Task 1: Register the plan and convert references to ranges

**Files:**
- Modify: `src/plans.js`, `lib/bible.js`, `tests/plans.test.js`, `tests/bible.test.js`

**Interfaces:**
- Produces:
  - `plans: Plan[]` = `[oneYear, chronological]`; `getPlan(id: string): Plan | undefined`. Plan ids: `one-year-bible`, `chronological-bible-in-a-year`.
  - `type Range = { ref: string, id: string, end: string }` — `ref` is the display text, `id` the passage ID to request, `end` the last verse or chapter ID (`"GEN.2.25"`, or `"GEN.3"` for chapter-level ends).
  - `toRanges(ref: string): Range[]` in `lib/bible.js`. Replaces `toPassageId`; throws `Error` on an unknown book or unparseable text.
  - `isFromInRange(from: string, range: Range): boolean`.
  - `nextVerseId(lastId: string): string` — `"GEN.8.16"` → `"GEN.8.17"`.
  - `isAllowedRef` now covers every registered plan (unchanged signature).

- [ ] **Step 1: Write failing tests** in `tests/bible.test.js` (replace the `toPassageId` block) using `it.each`:
  - `toRanges('Genesis 1:1-2:25')` → `[{ ref:'Genesis 1:1-2:25', id:'GEN.1.1-GEN.2.25', end:'GEN.2.25' }]`
  - `'Genesis 1-3'` → `id:'GEN.1-GEN.3', end:'GEN.3'`
  - `'Psalm 20'` → `id:'PSA.20', end:'PSA.20'`
  - `'Proverbs 10:5'` → `id:'PRO.10.5', end:'PRO.10.5'`
  - `'Psalm 119:89-176'` → `id:'PSA.119.89-PSA.119.176', end:'PSA.119.176'`
  - `'Numbers 36:1-Deut 1:46'` and `'Genesis 50:1 - Exodus 2:10'` (normalizes) → cross-book ids
  - `'Obadiah'` → `id:'OBA.1', end:'OBA.1'`; same for `'Jude'`, `'2 John'`, `'3 John'`, `'Philemon'`
  - `'Song of Solomon 1-8'` → `id:'SNG.1-SNG.8'`
  - `'Psalm 43-45, 49, 84-85, 87'` → 4 ranges with `ref` `'Psalm 43-45'`, `'Psalm 49'`, `'Psalm 84-85'`, `'Psalm 87'` and ids `PSA.43-PSA.45`, `PSA.49`, `PSA.84-PSA.85`, `PSA.87`
  - `'Hezekiah 1-2'` throws.
  - For every reading in every plan, `toRanges(r.ref)` does not throw, returns 1 to 6 ranges, and each `id` matches `/^[1-3A-Z]{3}\.\d+(\.\d+)?(-[1-3A-Z]{3}\.\d+(\.\d+)?)?$/`.
  - `isFromInRange`: with range `GEN.1.1-GEN.8.22`: `'GEN.8.17'` true, `'GEN.8.23'` true (API moves on; accept up to verse 200 within the end chapter), `'GEN.9.1'` false, `'EXO.1.1'` false, `'GEN.1.1'` true, `'nonsense'` false; with chapter-level `GEN.1-GEN.3` (`end:'GEN.3'`): `'GEN.2.40'` true, `'GEN.4.1'` false; cross-book `GEN.50.1-EXO.2.10`: `'EXO.1.5'` true, `'EXO.2.11'` false.
  - `nextVerseId('GEN.8.16')` is `'GEN.8.17'`.
  In `tests/plans.test.js`: both plans are registered with their ids; `getPlan('chronological-bible-in-a-year')` is defined; for every date of 2024 and for each plan `getReadings(plan, d)` returns 1 to 4 readings.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL (new exports missing).
- [ ] **Step 3: Implement** `plans` registration and `getPlan` in `src/plans.js` (import the chronological JSON with `with { type: 'json' }`, as the One Year import does). Implement `toRanges`, `isFromInRange`, `nextVerseId` in `lib/bible.js`. Add a `BOOK_ORDER` (unique values of `BOOKS` in canonical order) for cross-book comparison, and the `Obadiah`/`Jude`/`2 John`/`3 John`/`Philemon` single-chapter handling. A list's parts after the first inherit the first part's book. Display `ref` of a non-list reading is its normalized text; of a list part, `"<Book> <part>"`. Remove `toPassageId` and update its one use in `api/passage.js` temporarily only if needed to keep the suite green (Task 2 rewrites it).
- [ ] **Step 4: Run `npm test`.** Expected: PASS (whole suite).

---

### Task 2: Passage function with truncation, parts and `from`

**Files:**
- Modify: `api/passage.js`, `tests/passage-api.test.js`

**Interfaces:**
- Consumes: `toRanges`, `isFromInRange`, `nextVerseId`, `isAllowedRef`, `normalizeRef`, `buildPassageUrl`, `TRANSLATIONS`, `DEFAULT_TRANSLATION`, `COPYRIGHT` handling from the API response.
- Produces: `GET /api/passage?q=<ref>&t=<niv|nlt>[&part=<n>&from=<verseId>]`.
  - 200 body: `{ ref: string, translation: string, copyright: string, parts: Array<{ ref: string, html: string, next: string | null }> }`. Without `part`, `parts` has one entry per range of the reading, in order. With `part` and `from`, `parts` has exactly one entry, for range index `part`, starting at `from`.
  - `next` is `nextVerseId(<last returned verse>)` when truncated, else `null`.
  - Truncated ⇔ response `data.verseCount >= 200` and (the range's `end` is a chapter ID, or the returned `data.id` end differs from the range's `end`). The returned last verse is the part of `data.id` after the last `-`.
  - A continuation request uses passage ID `` `${from}-${range.end}` ``. If the upstream request for it returns a non-2xx status, or a returned `data.id` whose first chapter is after the range's end chapter, the part is `{ ref, html: '', next: null }` (treated as complete, not an error).
  - Errors: 400 for any parameter rule in Global Constraints; 500 if `API_BIBLE_KEY` is unset; 503 if any needed upstream request fails (other than the continuation case above) or `fetch` rejects. Ranges are fetched sequentially.

- [ ] **Step 1: Write failing tests** (mock `fetch`; helper builds a response `{ ok, status, json: async () => ({ data: { id, content, verseCount, copyright } }) }`):
  - one-range reading, complete: 200, `parts` length 1, `next: null`, 1 fetch, URL contains `/passages/PSA.23.1-PSA.23.6`.
  - list reading `Psalm 43-45, 49, 84-85, 87`: 4 fetches in order, 4 parts with the right `ref`s.
  - truncated verse-level range: request `Genesis 1:1-8:22`-style reading (use a plan reading or a registered fixture ref such as one with a verse end) where response is `verseCount:200`, `id:'GEN.1.1-GEN.8.16'` and requested end differs → `next:'GEN.8.17'`.
  - chapter-level end with `verseCount:200` → `next` set; with `verseCount:80` → `next:null`.
  - exactly-200-and-complete verse-level (returned end equals requested end) → `next:null`.
  - only one part of a list truncated → `next` only on that part.
  - continuation: `part=0&from=GEN.8.17` fetches `GEN.8.17-<end>`, returns one part; a start past a chapter end (`from` verse beyond chapter) whose response `id` starts in the next chapter is returned normally; a continuation upstream 404 → 200 with `html:''`, `next:null`; a continuation whose returned id starts after the range's end chapter → `html:''`, `next:null`.
  - 400 without any fetch for: `part` without `from`; `from` without `part`; `part=abc`; `part` out of range; `from` outside the range or for another book; extra param `x=1`; unknown `t`; non-canonical `q`.
  - 500 with no key; 503 when any fetch returns non-ok or rejects (list reading: second part failing fails the whole response).
  - copyright returned equals the upstream `data.copyright`; `Cache-Control` header as in Global Constraints; `api-key` header sent.
- [ ] **Step 2: Run `npm test -- tests/passage-api.test.js`.** Expected: FAIL.
- [ ] **Step 3: Implement the handler** to the interface above. Keep the existing helper style; no new dependencies.
- [ ] **Step 4: Run `npm test`.** Expected: PASS (whole suite; the old single-part passage tests are replaced by the new shape).

---

### Task 3: Client request shape and tap to show

**Files:**
- Modify: `src/api.js`, `src/main.js`, `src/style.css`, `tests/api-client.test.js`, `tests/main.test.js`

**Interfaces:**
- Consumes: the Task 2 response shape.
- Produces:
  - `fetchPassage(ref: string, translation: string, signal?: AbortSignal, cont?: { part: number, from: string }): Promise<{ ref, translation, copyright, parts: Array<{ ref, html, next }> }>` in `src/api.js`. URL: `/api/passage?q=<normalized ref>&t=<translation>` plus `&part=<n>&from=<id>` when `cont` is given. Throws `Error` with the server's message on non-2xx.
  - `createApp(root, deps?: { fetchPassage })` unchanged signature, new behavior below. Returns `{ selectDay, selectTab }` as before.

Behavior:
- On open and on `selectDay`/Prev/Next/picker/Today: render header, tabs and the selected reading's reference with a `<button class="show">Show verses</button>` in `.passage`; **no** `fetchPassage` call; any in-flight request is aborted; per-day loaded readings are cleared.
- Click `.show`: sets the day revealed and loads the selected reading. A second click while loading makes no second request.
- When revealed: `selectTab(i)` loads that reading if not yet loaded for this day and translation; a loaded reading is shown from memory (no request). Changing translation clears loaded readings and reloads the open reading (stays revealed).
- Loaded reading renders each part's `html`; when more than one part, each is preceded by `<div class="part-h">` with the part's `ref`. The footer's `.pc` shows the response `copyright`.
- Loading and error states and Retry behave as today; stale responses are ignored.
- `selectTab` before reveal only changes the selected tab and heading (no request).

- [ ] **Step 1: Write failing tests.** `tests/api-client.test.js`: URL for `fetchPassage('Genesis 50:1 - Exodus 2:10','nlt')` equals `/api/passage?q=Genesis%2050%3A1-Exodus%202%3A10&t=nlt`; with `{ part: 1, from: 'GEN.8.17' }` the URL ends `&part=1&from=GEN.8.17`. `tests/main.test.js` (update existing tests to the new response shape and no auto-load): opening makes 0 calls and shows `.show`; `.show` click makes 1 call for tab 0's reference; double click → still 1 call; then `selectTab(2)` → 2 calls total; selecting tab 2 again → still 2; `selectDay(...)` → button `.show` visible again, no new call; translation change before reveal → 0 calls, after reveal → 1 new call for the open reading and loaded readings cleared; multi-part response shows `.part-h` headings with the part refs; stale-response and abort test adapted to tab switches after reveal; error + Retry test adapted; footer shows the returned copyright after loading; text-size tests keep passing without a reveal; the Feb 29 test and the "highlights Today" test keep passing.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement** in `src/api.js` and `src/main.js` per the behavior above. Style `.show` and `.part-h` using the mockup's rules in `src/style.css`.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.

---

### Task 4: Continue reading

**Files:**
- Modify: `src/main.js`, `src/style.css`, `tests/main.test.js`

**Interfaces:**
- Consumes: `parts[i].next` from the response; `fetchPassage(..., cont)` from Task 3.
- Produces: under a part whose `next` is set, a `<div class="cut">` note ("Showing the first 200 verses of <part ref>.") and `<button class="cont">Continue reading</button>`. Clicking it calls `fetchPassage(readingRef, translation, signal, { part: i, from: next })`, appends the returned part's `html` after that part's existing text, updates that part's `next` (button stays if still set, disappears if `null`), and counts as one request. The button is disabled while its request is in flight (no double requests).

- [ ] **Step 1: Write failing tests:** response with `next:'GEN.8.17'` shows `.cont`; clicking calls the fake fetch with `(ref, 'niv', signal, { part: 0, from: 'GEN.8.17' })`; returned html is appended after the first chunk (both visible); `.cont` gone when the second response has `next:null`; `.cont` remains when it has another `next`; in a 3-part response where only part 1 has `next`, exactly one `.cont` exists and its request uses `part: 1`; double-click makes one request; a failing continuation shows an error with Retry and keeps the already-loaded text; changing translation after Continue reloads from the first chunk (appended text gone, `.cont` per the new response); switching tab and back keeps the appended text for that translation.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement** Continue in `src/main.js`, storing the loaded reading as `{ parts: [{ ref, html, next }] }` so appended text is kept per tab; style `.cont` and `.cut` from the mockup.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.

---

### Task 5: Plan picker and variable tabs

**Files:**
- Modify: `src/main.js`, `src/style.css`, `tests/main.test.js`

**Interfaces:**
- Consumes: `plans`, `getPlan`, `getReadings`.
- Produces: the header plan `<select aria-label="Plan">` lists every registered plan by `name`; the choice is saved in `localStorage` key `planId` (unknown or missing values fall back to `one-year-bible`). Changing plan resets to tab 0, un-reveals, clears loaded readings, aborts in-flight requests, and makes no request. `.tabs` has one tab per reading of the day (1 to 4) laid out in equal columns (`grid-template-columns: repeat(<count>, 1fr)`). Each tab shows `label` and `ref`; on narrow screens the compact tab shows `label` (truncated with an ellipsis if long). The footer shows the selected plan's `copyright`. `createApp` selects an invalid tab index back to 0 when a day or plan has fewer readings.

- [ ] **Step 1: Write failing tests:** the plan select has 2 options with the two plan names and no disabled placeholders; default is One Year; choosing chronological saves `planId`, re-renders, and makes 0 requests; a stored `planId` of `chronological-bible-in-a-year` is used on start, a bogus one falls back; on a chronological day with 1 reading (e.g. 2026-01-01 in the chronological plan) there is exactly 1 tab and `selectTab(2)` is ignored or clamped without error; on a 3-reading day (e.g. 2026-05-04) there are 3 tabs; switching plan while on tab 3 of a One Year day lands on tab 0; the footer shows the chronological plan's copyright after switching; the selected plan's references drive the request (reveal on chronological Jan 1 requests `Genesis 1-3`).
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement** the picker, variable tab rendering and the compact-label CSS (adjust the existing `.tab .s` rule so it shows the reading's label rather than the old fixed OT/NT/Psalm/Proverbs set; remove the fixed `SHORT` list).
- [ ] **Step 4: Run `npm test` and `npm run build`.** Expected: PASS and `built in`.

---

### Task 6: Live verification and docs

**Files:**
- Create: `scripts/verify-passages.js`
- Modify: `README.md`, `docs/progress.md`

**Interfaces:**
- Produces: `node --env-file=.env.local scripts/verify-passages.js` runs the real `/api/passage` handler (imported directly) against the live API.Bible for a fixed sample and prints one line per case: reading, translation, number of parts, `next` set or not, calls used. Sample: a One Year verse range (`Genesis 1:1-2:25`), a chronological chapter range (`Genesis 1-3`), a single chapter (`Psalm 20`), a bare book (`Obadiah`), a list reading (`Psalm 43-45, 49, 84-85, 87`), the chronological reading with the most verses you can find from the plan (choose any reading spanning 7 or more chapters, such as `Revelation 12-18`), each in NIV and one in NLT. For any case that returns `next`, it follows `part`/`from` until `next` is `null` and prints the number of continues. It stops and reports if the total calls exceed 40.

- [ ] **Step 1: Write the script** to the description above (no unit test; it is a one-off check).
- [ ] **Step 2: Run it** (about 20 to 30 API calls). Expected: every case prints success; any reading with `next` ends after following Continue; no unhandled error. If a single-chapter ID or bare-book ID is rejected, fix `toRanges` (emit `X-X` for single chapters) with a failing test first, then rerun.
- [ ] **Step 3: Update `README.md`** (two plans, tap to show and Continue, `scripts/verify-passages.js`, the 200-verse cap and monthly quota) and **`docs/progress.md`** (log entry dated today, move "Long passages" and the chronological items out of Open items as completed, keep remaining open items: source rights, Luke 11 duplicate, function time limit on Vercel, phone check).
- [ ] **Step 4: Run `npm test` and `npm run build`.** Expected: all pass; leave everything uncommitted and tell the owner.
