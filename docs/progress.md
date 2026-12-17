# Progress

Last updated: 2026-12-17

## Log

### 2026-12-17 — Design: tap to show, Continue, chronological plan
- Checked API.Bible's real limits: 5,000 calls per month (a call costs one regardless of verse count) and a silent 200-verse cap per passage. A test call showed truncation is detectable: the returned `id` ends early and `verseCount` is 200. Chapter-only ranges like `GEN.1-GEN.3` work.
- Decided with the owner: switching days shows only the readings and a Show verses button (no API call); a Continue button loads the rest of a reading over 200 verses (chosen over auto-stitching, to save calls).
- Wrote `docs/superpowers/specs/2026-12-17-tap-to-show-and-chronological-plan-design.md`. Awaiting the owner's review before an implementation plan.
- Committed and pushed the chronological plan JSON (`6802a5e`).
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
- **Translations:** NIV (default) and NLT through API.Bible, chosen from the header dropdown and remembered per device. Footer shows the copyright notice API.Bible returns for each passage.
- **Passage function:** `/api/passage` takes `q` (reference) and `t` (translation). It only accepts references from the plan, in canonical form, with no other query params. The key stays server-side (`API_BIBLE_KEY`).
- **Text size:** − / + buttons left of the translation dropdown, six steps (85% to 175%), remembered per device.
- **Favicon:** sword emoji (🗡️) as the browser tab icon. The phone home-screen icon is still the brown book square.
- **Install to phone:** web manifest, icons and a service worker that caches the app shell only, never passage text.
- **Local dev:** `npm run dev` also serves `/api/passage` (reads `.env.local`).
- **Tests:** 47 tests passing (dates, plan lookup, reference conversion, API function, UI, service worker).
- **Review:** whole-branch review done; the two Important findings (quota abuse via query params, scroll to top on switch) were fixed.
- **Abuse protection:** per-visitor rate limit added by the owner on `/api/passage` in the Vercel Firewall (2026-12-16). The exact limit and action are set in the Vercel dashboard and are not recorded here.

## Decisions
- ESV dropped: the ESV API did not work out for this project (reason given by the owner: it did not allow use by an app built with AI), and API.Bible does not carry the ESV. Switched to NIV and NLT. See README.
- No accounts, progress tracking or "mark as read".
- Feb 29 shows Feb 28's readings (the plan has 365 days).

## Open items
- **Cache length:** responses use a 1-hour CDN cache. Raising it (and adding a browser cache) would further limit API calls, but the NIV/NLT terms on caching have not been checked.
- **Monthly quota:** 5,000 API.Bible calls a month. Normal one-person use is a few hundred. Usage should be watched in the API.Bible dashboard.
- **Long passages:** API.Bible returns at most 200 verses per call and cuts off the rest. The design (tap to show + Continue button) handles it; not built yet.
- **Vercel deploy:** whether the function bundles the plan JSON correctly on Vercel has not been confirmed end to end.
- **Phone check:** the layout, poetry and heading styles have not been checked on a real phone.
- **Truncation notice:** no message is shown if a passage is returned shortened, and a blank API response shows as an empty page.
- **Leftover:** the design doc and plan still mention the ESV in places; the design doc has a revision note at the top.
- **Sharing:** the reading plan is © Tyndale House Publishers, used by permission, so the app is for personal use unless permission is obtained.
- **Merge:** `feature/app` has not been merged to `main`.

## Chronological plan: before it can be used
- Readings are chapter-level ("Genesis 1-3"), lists ("Psalm 7, 27, 31"), or bare single-chapter books ("Obadiah", "Jude"), and a day can have 1 to 3 readings. The app currently only handles verse-level refs and always shows exactly four tabs, so passage conversion, the allow-list, tab labels and the plan picker all need work.
- Luke 11 is read twice (Oct 13 and Oct 25 "Luke 10-11"); this is in the source PDF and was kept.
- Source copyright is Back to the Bible; permission to use it in the app has not been checked.

## Ideas for later
- See `docs/stretch-goals.md` for the planned stretch goals.
- Other reading plans (the plan format is already data-driven).
- Other translations (add an id to `TRANSLATIONS` in `lib/bible.js`).
- Refresh the page when the app is reopened on a new day.
