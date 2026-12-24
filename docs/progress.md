# Progress

Last updated: 2026-12-23

## Log

### 2026-12-23 — M'Cheyne info
- Expanded the M'Cheyne plan's info text from three paragraphs to five (who he was, the four readings, family and private reading, the shared congregation reading, and how to carry on after a missed day). Wording drafted by Claude for the owner to edit.

### 2026-12-19 — M'Cheyne plan
- Added a README section explaining the CDN caching and how it saves API calls (owner's request).
- On phones the One Year tabs now read OT and NT instead of Old Testament and New Testament; wider screens are unchanged.
- Added a round "i" button left of − / + on the reading screen. It opens a small dialog describing the open plan (`description` in each plan's JSON; wording drafted by Claude for the owner to edit). Closes with Close, Esc or a tap outside.
- The dialog ends with a "Source" link to where the plan's schedule came from (`link` in each plan's JSON), opening in a new tab. All three addresses loaded when checked.
- The dialog now has two tabs: About (the description and source) and Full plan (twelve month buttons; each opens that month's dates and readings, with ‹ Months to go back).
- Renamed the plan's button to "M'Cheyne Bible Reading Plan" (owner's wording).
- Added the M'Cheyne calendar as a third plan (`plans/mcheyne.json`, from `mcheynelan.pdf`): 365 days, four readings each. Checked that it covers the Old Testament once and the New Testament and Psalms twice. Fixed one misprint (March 6 shows 2 Corinthians 1, meant 5) and the spelling "Phillipians"; Isaiah 9:7 is read on two days as printed. Permission to republish the calendar is unchecked.

### 2026-12-17 — Built: tap to show, Continue, chronological plan
- Filled the verse of the day list with the owner's 39 references on hope, plus Romans 5:1 (40 entries). Job 13:15a is stored as the whole verse (13:15).
- Browser tab title changed to "My Daily Bread" to match the landing page heading.
- Added a verse of the day above the plans on the landing page, from a curated list in `verses/daily-verses.json` (only Romans 5:1 so far; the owner will supply more). Checked against the real API in NIV and NLT. The verse has a double hairline frame and its copyright sits at the bottom of the page. The landing page heading is now the title "My Daily Bread" instead of the date.
- Added a landing page: today's date and one button per plan (`src/landing.js`, `startApp` in `src/main.js`). The reading screen has ‹ Plans instead of the plan dropdown, and the back button returns to the landing page.
- Show verses is now the whole reading card: a soft central gradient with no button border (CSS only; checked in headless Chrome in light and dark).
- Added `mockup/date-picker.html` with three date picker layouts (calendar icon, tappable heading, arrows beside the date); the owner picked B.
- Built option B: the date heading (with ▾) is now the date picker and the separate date box is gone.
- Replaced the wide plan dropdown with a compact "📖 Plans ▾" button that opens the same native menu (the owner's idea; long plan names took too much width).
- Implemented the plan `docs/superpowers/plans/2026-12-17-tap-to-show-and-chronological-plan.md` (6 tasks), test-first. Committed and pushed as `72d955b`.
- `lib/bible.js`: `toRanges` converts every reference form in both plans (verse ranges, chapter ranges, single chapters, lists, bare single-chapter books, cross-book) into API.Bible ranges; `isFromInRange` and `nextVerseId` support Continue.
- `/api/passage`: fetches a reading's ranges one after another, detects the 200-verse cap (`verseCount` 200 and the returned id ends early), and returns `parts: [{ ref, html, next }]`. Accepts `part` and `from` to continue one part; rejects anything out of range with 400 and no upstream call.
- Client: Show verses button (no calls on open or day change), tabs load lazily once revealed, Continue reading button per cut-off part, plan picker with both plans (saved per device), 1 to 4 tabs per day.
- Live check against the real API with `scripts/verify-passages.js`: 9 cases passed using 12 calls (verse and chapter ranges in both translations, single chapter, bare book, 4-part list, cross-book, and two forced continues).
- A fresh reviewer found no Critical issues and one Important one (endless spellings of `part`/`from` could bypass the cache and burn the quota); fixed: no leading zeros, verse capped at 200. 119 tests pass and the build succeeds. Not yet looked at in a real browser or on a phone.
- Rulings made while building: verse-level `from` ends are strict while chapter-level ends are lenient; only 400/404 on a continuation mean "nothing left" (429/5xx still show an error); desktop tabs drop a label that repeats the reference; the note under a cut-off part reads "More of <ref> to load."

### 2026-12-17 — Design: tap to show, Continue, chronological plan
- Checked API.Bible's real limits: 5,000 calls per month (a call costs one regardless of verse count) and a silent 200-verse cap per passage. A test call showed truncation is detectable: the returned `id` ends early and `verseCount` is 200. Chapter-only ranges like `GEN.1-GEN.3` work.
- Decided with the owner: switching days shows only the readings and a Show verses button (no API call); a Continue button loads the rest of a reading over 200 verses (chosen over auto-stitching, to save calls).
- Wrote `docs/superpowers/specs/2026-12-17-tap-to-show-and-chronological-plan-design.md`. Awaiting the owner's review before an implementation plan.
- Committed and pushed the chronological plan JSON (`6802a5e`).
- Approved the design and wrote the implementation plan: `docs/superpowers/plans/2026-12-17-tap-to-show-and-chronological-plan.md` (6 tasks). Extra API checks while planning: single-chapter IDs (`PSA.20`, `OBA.1`) work, a range can end at a chapter ID, and a start past a chapter's end moves to the next chapter, so Continue needs no chapter-end special case. Longest list reading is 6 parts. Not built yet.
- Built a throwaway clickable mockup of the new behavior at `mockup/tap-to-show.html` (real plan data for both plans, placeholder text, a call counter).

### 2026-12-16 — First build, ESV to API.Bible switch, polish
- Read the One Year Bible PDF and generated `plans/one-year-bible.json` (365 days, 4 readings each).
- Built a clickable mockup, then iterated on it with the owner: removed "mark as read" and prev/next reading buttons, added sticky reading tabs and a phone/desktop responsive layout.
- Wrote the design doc and implementation plan, then built the app: dates and plan lookup, the passage function, the UI, install-to-phone support. A whole-branch review found two Important issues (quota abuse through extra query params, and no scroll-to-top when switching); both were fixed with tests.
- Switched from the ESV API to API.Bible (NIV default, NLT) after the ESV API did not work out. Added the translation dropdown, reference-to-passage-id conversion, per-passage copyright footer and a local dev server that serves `/api/passage`. Verified live against API.Bible for both translations.
- Polished the header: removed the small Today/year text, adjusted spacing around the date and buttons, added a subtle Today-button highlight.
- Talked through ways to protect the 5,000 calls/month quota. The owner added a per-visitor rate limit in the Vercel Firewall. A longer cache is still open.
- Everything is committed and pushed on `feature/app`.
- Added text size buttons (− and +) next to the translation dropdown. Six sizes from 85% to 175%, remembered per device; verse text, headings and verse numbers all scale. Not yet checked on a real phone.
- Created `plans/chronological-bible-in-a-year.json` (365 days, 459 readings) from the Joni and Friends / Through the Bible chronological schedule PDF. Not yet registered in `src/plans.js`, so the app doesn't show it. Checked: 365 unique dates with correct month lengths, and every one of the Bible's 1,189 chapters appears. One PDF typo fixed (May 11: "2 Sam10" read as "2 Samuel 10"). The first PDF tried (Blue Letter Bible) was set aside; it has no dates.
- Added `docs/stretch-goals.md` with three ideas: more reading plans, a daily verse display, and a verse memorization feature.
- Added a sword emoji (🗡️) favicon, and a `CLAUDE.md` asking that this progress doc be updated whenever work is done. The owner also added the deployed site link to the README (https://daily-bible-reading-5solas.vercel.app/). `feature/app` is the default branch on GitHub; there is no `main` there.

## Status
Working web app on branch `feature/app` (pushed to GitHub, not yet merged to `main`). Runs locally with `npm run dev`. Deployed to Vercel with `API_BIBLE_KEY` set.

## Done
- **Plan data:** `plans/one-year-bible.json`, all 365 days parsed from the One Year Bible PDF (4 readings per day).
- **UI:** responsive page ported from the mockup. Date, Prev/Next, date picker, Today button, four reading tabs (sticky), dark mode, phone and desktop layouts. Today button text is tinted when viewing today.
- **Tap to show and Continue:** opening or changing day makes no API call; Show verses loads the open reading, other tabs load when tapped; Continue reading loads the rest of a reading over 200 verses (one call per tap).
- **Plans:** One Year, Chronological Bible-in-a-Year and M'Cheyne, chosen on the landing page (not saved); tabs follow each day's 1 to 4 readings.
- **Translations:** NIV (default) and NLT through API.Bible, chosen from the header dropdown and remembered per device. Footer shows the copyright notice API.Bible returns for each passage.
- **Passage function:** `/api/passage` takes `q` (reference), `t` (translation) and, to continue, `part` and `from`. It only accepts references from the registered plans, in canonical form, with no other query params. The key stays server-side (`API_BIBLE_KEY`).
- **Plan info:** an "i" button on the reading screen opens a dialog with the plan's description and source link, and the full plan by month.
- **Text size:** − / + buttons left of the translation dropdown, six steps (85% to 175%), remembered per device.
- **Favicon:** sword emoji (🗡️) as the browser tab icon. The phone home-screen icon is still the brown book square.
- **Install to phone:** web manifest, icons and a service worker that caches the app shell only, never passage text.
- **Local dev:** `npm run dev` also serves `/api/passage` (reads `.env.local`).
- **Tests:** 145 tests passing (dates, plan lookup, reference conversion, API function, UI, service worker).
- **Review:** whole-branch review done; the two Important findings (quota abuse via query params, scroll to top on switch) were fixed.
- **Abuse protection:** per-visitor rate limit added by the owner on `/api/passage` in the Vercel Firewall (2026-12-16). The exact limit and action are set in the Vercel dashboard and are not recorded here.

## Decisions
- **Verse of the day:** a hand-picked list of references stored in the app, one per date, repeating when shorter than the year (not random). Verse text comes from API.Bible and is cached for a day.
- **Landing page every time** (owner's choice): the app always opens on the landing page, including after a reload, rather than the last plan. The plan is no longer saved per device.
- ESV dropped: the ESV API did not work out for this project (reason given by the owner: it did not allow use by an app built with AI), and API.Bible does not carry the ESV. Switched to NIV and NLT. See README.
- No accounts, progress tracking or "mark as read".
- Feb 29 shows Feb 28's readings (the plan has 365 days).

## Open items
- **Cache length:** responses use a 1-hour CDN cache. Raising it (and adding a browser cache) would further limit API calls, but the NIV/NLT terms on caching have not been checked.
- **Monthly quota:** 5,000 API.Bible calls a month. Normal one-person use is a few hundred. Usage should be watched in the API.Bible dashboard.
- **Long passages:** built (Continue button). Unknown whether any real reading in either plan exceeds 200 verses; the live check did not hit the cap.
- **Vercel deploy:** whether the function bundles the plan JSON correctly on Vercel has not been confirmed end to end.
- **Phone check:** the layout, poetry and heading styles have not been checked on a real phone.
- **Review leftovers (minor, not fixed):** a chapter-level reading of exactly 200+ verses shows a Continue button that returns nothing; `nextVerseId` assumes a verse-form id on a truncated response (unverified live); re-tapping the current tab cancels an in-flight Continue; `t=constructor` burns one upstream call (use `Object.hasOwn(TRANSLATIONS, t)`).
- **Blank response:** an empty API response shows as an empty passage with no error.
- **Function time:** a list reading makes up to 6 sequential API calls in one function run; not yet confirmed to fit Vercel's function time limit on the deployed site.
- **Deploy check:** the tap-to-show, Continue and chronological changes are pushed (`72d955b`); the deployed site has not been checked in a browser or on a phone.
- **Leftover:** the design doc and plan still mention the ESV in places; the design doc has a revision note at the top.
- **Sharing:** the reading plan is © Tyndale House Publishers, used by permission, so the app is for personal use unless permission is obtained.
- **Merge:** `feature/app` has not been merged to `main`.

## Chronological plan
- Luke 11 is read twice (Oct 13 and Oct 25 "Luke 10-11"); this is in the source PDF and was kept.
- Source copyright is Back to the Bible; permission to use it in the app has not been checked.
- The plan is built into the app now (picker, references, tabs); see the 2026-12-17 "Built" log entry.

## Ideas for later
- See `docs/stretch-goals.md` for the planned stretch goals.
- Other reading plans (the plan format is already data-driven).
- Other translations (add an id to `TRANSLATIONS` in `lib/bible.js`).
- Refresh the page when the app is reopened on a new day.
