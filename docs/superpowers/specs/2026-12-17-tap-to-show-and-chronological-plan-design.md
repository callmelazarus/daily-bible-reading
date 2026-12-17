# Tap to Show Verses, Long-Passage Continue, and the Chronological Plan — Design

Builds on `2026-12-16-daily-bible-reading-design.md` (as revised: API.Bible, NIV default, NLT). This document covers three connected changes. Everything not mentioned here stays as it is.

## Intent
The chronological plan has bigger passages than the One Year plan, and API.Bible's free plan allows 5,000 calls a month and returns at most 200 verses per call. The owner wants to spend calls only on what is actually read:
1. Switching days shows no verses and makes no API call. The reader taps "Show verses" to load the passage.
2. A reading longer than 200 verses loads its first part, with a "Continue reading" button for the rest.
3. The Chronological Bible-in-a-Year plan becomes a second plan, which needs the app to handle its different shape.

## Goals
- Browsing days costs zero API calls.
- One tap loads only the reading currently selected; other readings load when their tab is tapped, with no further "show" tap that day.
- A long passage is never silently cut off: the reader sees where it stopped and can continue.
- The chronological plan can be selected and read like the One Year plan.

## Non-goals
- Pre-loading, caching passage text in the browser, or offline text.
- Reading progress, accounts, or "mark as read".
- Pro-plan features or commercial use.

## Anti-goals
- Never show a truncated passage as if it were complete.
- Never let the continue mechanism be used to request arbitrary passages.
- No extra taps for readers beyond Show verses and Continue.

## Verified constraints (checked against API.Bible's docs and real calls, 2026-12-17)
- **Quota:** Starter plan = 5,000 API calls per month, resets monthly, no overage billing; past the limit the service stops until next month. A call costs one regardless of verse count. Sources: docs.api.bible/getting-started/rate-limiting; care.api.bible/article/378-comparing-api-bible-plans.
- **Verse cap:** a passage request returns at most 200 verses and cuts the rest off silently (docs.api.bible/guides/passages).
- **Truncation is detectable:** a test request for `GEN.1.1-GEN.8.22` returned 200 verses, `verseCount: 200`, and a returned `id`/`reference` of `GEN.1.1-GEN.8.16` — i.e. the end of what was returned. A response is truncated when its returned `id` ends earlier than the requested range.
- **Chapter-only ranges work:** `GEN.1-GEN.3` returns Genesis 1:1–3:24 (`verseCount` 80) with a resolved `id`. No verse numbers are needed for whole-chapter readings.
- Starter plan is non-commercial only and allows 3 copyrighted Bibles (the app uses 2). Commercial use of the NIV is not available.

## Approaches considered
- **A. Stitch automatically.** The function keeps requesting until the whole reading is covered. Seamless, but a long reading costs several calls even if the reader only wanted the start. Rejected for cost.
- **B. Continue button (chosen).** Load the first part (up to 200 verses); a button loads the next part. Fewest calls; a long reading arrives in installments.
- **C. Chapter by chapter.** Never hits the cap (longest chapter is 176 verses) but uses many more calls. Rejected.

The owner chose B, and chose to keep tap-to-show for every day, including today.

## Design

### 1. Tap to show
- Opening the app, switching day, or using the date picker shows the day's readings (tab labels and references) and, in the reading area, the selected reading's reference with a "Show verses" button. No API call is made.
- Tapping Show verses loads the selected reading. The day then counts as revealed: tapping another tab loads that reading immediately; changing translation reloads the open reading in the new translation. A reading already loaded in the current translation is not requested again while the reader stays on that day.
- Moving to another day (Prev, Next, picker, Today) un-reveals. Reveal state is kept in memory only; reloading the page also hides verses.
- Text size and translation choices behave as today.

### 2. Long passages and Continue
- `/api/passage` accepts an optional `from` parameter: a verse ID inside the requested reading's range, naming where the next part begins.
- The function requests `from`-to-end-of-reading (or the whole reading when `from` is absent). If the response's returned `id` ends before the requested end, the response is truncated.
- The function's response adds a `next` field: `null` when the reading is complete, otherwise the verse ID where the next part begins.
- The client shows a "Continue reading" button under the text when `next` is set. Tapping it requests the next part and appends it below the existing text; the button reappears if that part is truncated too. Each Continue is one API call.
- Working out `next`: it is the verse after the last returned verse. When the cut falls exactly at the end of a chapter, the next verse is verse 1 of the following chapter. The builder must handle this case and test it.
- Abuse limits: `from` is only valid if it is a verse inside the range of the allowed reading in `q`. Bad values return 400 with no API call. The builder may add a signed `next` token (so only values the function itself issued are accepted) if range checking alone leaves too many distinct URLs; the existing firewall rate limit stays.
- Responses keep the existing cache header.

### 3. Chronological plan
- Plan data: `plans/chronological-bible-in-a-year.json` (already created: 365 days, 459 readings). It is registered in `src/plans.js` alongside the One Year plan.
- **Plan picker:** the header's plan dropdown lists both plans, remembers the choice per device, and defaults to the One Year plan. The disabled placeholders are removed.
- **Variable readings:** a day has 1 to 3 readings here (4 in the One Year plan). Tabs come from the day's readings, using each reading's `label`. On phones, where tabs are compact, the label is used (book names may need truncating).
- **Reference forms the function must convert** (allow-list built from every registered plan, as today):
  - verse ranges (`Genesis 1:1-2:25`, `Psalm 119:89-176`)
  - whole-chapter ranges (`Genesis 1-3`, `Psalm 20`), converted to passage IDs like `GEN.1-GEN.3`
  - lists (`Psalm 7, 27, 31, 34, 52`, `Psalm 43-45, 49, 84-85, 87`): each comma-separated part is its own range and its own call; the parts show together in one reading, in order
  - bare single-chapter books (`Obadiah`, `Jude`, `2 John`, `3 John`, `Philemon`): chapter 1
  - the One Year plan's `Numbers 36:1-Deut 1:46` style, as today
- A list reading shows each part in order; Continue applies per part when one is truncated. A list reading makes one call per part when revealed (the builder may load parts one after another).

## Left to the builder
- How to name and structure the code (reveal state, continue state, chunk bookkeeping).
- Visual design of the Show verses and Continue buttons, within the existing style (quiet, accent colour).
- Verse-ID arithmetic for `next`, including chapter ends.
- Whether `from` is range-checked or signed.
- Handling of a day with a single reading (one tab).

## My calls (not yet confirmed with the owner)
- Reveal state lives in memory only and resets on every day change.
- The parts of a list reading load together on one tap rather than behind their own buttons.
- The chronological plan is added as a choice in the existing plan dropdown, default stays One Year.

## Open items
- **Source rights:** the chronological schedule is © Back to the Bible (via Joni and Friends); permission to use it in the app has not been checked. Same for the One Year plan (© Tyndale House).
- **Luke 11** is scheduled twice in the source (Oct 13 and Oct 25 as "Luke 10-11"); kept as published.
- **Time limit:** a list reading may need several sequential calls in one function run; confirm this fits the Vercel function time limit.
- **Quota watch:** expected use is a few calls a day; still watch the API.Bible dashboard.
