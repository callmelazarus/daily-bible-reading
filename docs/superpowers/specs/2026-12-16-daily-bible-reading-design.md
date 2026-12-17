# Daily Bible Reading — Design

> **Revision (2026-12-16):** The ESV API was dropped in favor of API.Bible, because the ESV is not available there and the ESV API was giving the reader trouble. Translations are now **NIV (default)** and **NLT**, chosen from the header dropdown and remembered on the device. Wherever this document says "ESV" or `ESV_API_KEY`, read "NIV/NLT" and `API_BIBLE_KEY`. The function calls `https://rest.api.bible/v1/bibles/{bibleId}/passages/{passageId}` with an `api-key` header; plan references are converted to passage IDs like `GEN.1.1-GEN.2.25`. The footer shows the copyright notice API.Bible returns with each passage. The ESV rate limits and verse caps below no longer apply; API.Bible's own limits do.

## Intent
A web app that shows the Bible readings for a given day of a reading plan, in the ESV, and works well on phones and computers. It starts with The One Year® Bible Reading Plan and is built so other plans can be added later. For now it shows the current day's readings and lets the reader move to other days.

## Goals
- Show today's readings for the selected plan: four readings per day (Old Testament, New Testament, Psalm, Proverbs) with the full ESV text.
- Move between days: previous/next, date picker, and a Today button.
- Switch between a day's readings with tabs. Long passages scroll as one page; the tabs stay pinned at the top.
- Good on phones and desktops. Installable to a phone home screen (PWA).
- Plans are data, not code: adding a plan means adding a file.
- Reliable ESV text, with Crossway's attribution requirements met.

## Non-goals (for now)
- Accounts, sync, or tracking progress (no "mark as read").
- Other translations (the design leaves room for them).
- Plans other than The One Year Bible (the format leaves room for them).
- Offline reading of passage text (the ESV storage terms are unclear; see Open items).
- A public launch. The plan's copyright is Tyndale House's, used by permission, so this is for personal use unless permission is obtained.

## Anti-goals
- The ESV API key must never be visible to the browser.
- The app must not bulk-download or store large amounts of ESV text.
- No clutter: nothing beyond the date, the reading tabs, and the passage.

## Approaches considered
- **A. Static web app plus a small serverless proxy (chosen).** Keeps the key private, free to host, matches the mockup, and leaves room for more later. Two pieces to deploy, but both live in one Vercel project.
- **B. Full server app (Next.js or similar).** One codebase, but heavier than needed and only worthwhile if accounts or a database arrive.
- **C. Browser calls the ESV API directly.** Simplest, but exposes the API key. Rejected.

The reader chose A and will host on Vercel, storing the key in Vercel's environment variables.

## Design

### Parts
1. **Front end**: a static page, based on the approved mockup (`mockup/index.html`). Plain HTML/CSS/JS or a light framework; the builder decides.
2. **Passage function**: one Vercel serverless function (for example `/api/passage?q=Genesis+1:1-2:25`). It reads `ESV_API_KEY` from Vercel environment variables, calls `https://api.esv.org/v3/passage/text/`, and returns the text plus the required copyright notice. The key never leaves the server.
3. **Plan data**: one JSON file per plan in the repo.

### Plan data format
One file per plan, for example `plans/one-year-bible.json`:
- plan name, source credit, and copyright line
- a list of days; each day has a month and day (or day number) and a list of readings, each with a label (Old Testament, New Testament, Psalm, Proverbs) and a reference string such as `Genesis 1:1-2:25`

The One Year Bible data was parsed from the reader's PDF: 365 days, all four readings each, verified by count. A reference such as `Genesis 50:1 - Exodus 2:10` crosses books; the ESV API accepts such ranges.

### Screens and behavior
- Opens on today's date with the Old Testament tab selected.
- Header: plan selector and translation selector (only the one plan and ESV are active at first).
- Date area: weekday and date, "Today" label when it is today, Prev and Next day buttons, a date picker, and a Today button.
- Four reading tabs showing the label and reference. On phones the pinned tabs become a compact row (OT, NT, Psalm, Proverbs) and the reference shows in the heading.
- The passage shows below with verse numbers and paragraph and poetry formatting. The footer carries the ESV copyright notice and a link to esv.org.
- Only the selected reading's text is requested, and only when needed. It is not fetched ahead for the whole year.
- Switching tabs shows the new passage from the top; long passages simply scroll.

### Dates
- The plan has 365 days and no Feb 29. On Feb 29, the app shows Feb 28's readings (the builder's call, flagged for the reader to confirm).
- Dates use the reader's local time zone.

### ESV API constraints (from Crossway)
- Limits: 5,000 requests per day, 1,000 per hour, 60 per minute.
- Passage size: a third-party summary says about 500 verses or half a book per query. Needs confirming against official terms.
- Requirements: display the ESV copyright notice and identify the text as ESV, with a link to esv.org on each page that uses the text. Non-commercial use is free; commercial use needs a license.
- Access can be revoked for misuse.

### Errors
- If the passage function fails or is throttled, show a clear message with a Retry button; the plan data and tabs still work.
- If a reference is truncated by the API (too long), show what came back and say it was shortened.

## Left to the builder
- Choice of framework and build tooling, within a static page plus one Vercel function.
- Visual details beyond the mockup.
- Short-lived caching of responses to stay inside limits (see Open items).

## Open items (check before relying on them)
- **ESV storage and caching terms.** Read Crossway's terms before caching passages on Vercel's CDN or in the browser. Until confirmed, use only short-lived caching of the current day's passages.
- **Longest passages.** Confirm no day in the plan exceeds the API's per-query cap; if one does, the function must split the request.
- **Leap day behavior.** Confirm showing Feb 28's readings on Feb 29 is what the reader wants.
- **Sharing the app.** Publicly sharing the plan needs Tyndale House's permission.
