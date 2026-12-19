# Daily Bible Reading

Shows the daily readings of a Bible reading plan, in the NIV (default) or NLT, with day navigation. Three plans: The One Year® Bible Reading Plan, the Chronological Bible-in-a-Year plan and the M'Cheyne Bible Reading Calendar.
Static Vite page + one Vercel function (`/api/passage`) that holds the API.Bible key.

Deployed site: https://daily-bible-reading-5solas.vercel.app/

## Bible text: API.Bible
All passage text comes from [API.Bible](https://scripture.api.bible/), which provides the NIV and NLT used here.

**Why not the ESV?** The ESV API was the first choice, but it didn't work out for this project: it didn't allow use by an app built with AI. API.Bible does not carry the ESV, so the app uses the NIV and NLT instead.

## How reading works
- Opening the app or changing day shows the day's readings (tabs and references) and a **Show verses** button. Nothing is requested from API.Bible until you tap it, so browsing days costs no calls.
- After you tap, each tab loads the first time you open it. Changing translation reloads the open reading.
- API.Bible returns at most 200 verses per request and silently drops the rest. When that happens the function reports where the text stopped and the app shows a **Continue reading** button that loads the next part.
- A reading made of several ranges (for example `Psalm 43-45, 49, 84-85, 87`) costs one call per range, up to 6.
- The plan starter tier allows 5,000 calls a month; a call costs one no matter how many verses it returns.

## Setup
1. Get an API key at https://scripture.api.bible/ (the account must have the NIV and NLT).
2. Local: put `API_BIBLE_KEY=...` in `.env.local` (git-ignored), then `npm run dev` (serves the page and `/api/passage`).
3. Deploy: in Vercel, Project → Settings → Environment Variables, add `API_BIBLE_KEY`; then `npx vercel` (preview) and `npx vercel --prod`.
4. On a phone, open the URL and choose "Add to Home Screen".

## Commands
`npm test` · `npm run build` · `npm run dev` · `node --env-file=.env.local scripts/list-bibles.js` (lists the Bibles your key can use) · `node --env-file=.env.local scripts/verify-passages.js` (live check of the passage function, about 12 API calls)

## Adding a plan or translation
- Plan: add a JSON file in `plans/` (same shape as `one-year-bible.json`, with a unique `id`) and register it in `src/plans.js`. References may be verse ranges (`Genesis 1:1-2:25`), chapter ranges (`Genesis 1-3`), single chapters (`Psalm 20`), comma lists (`Psalm 7, 27, 31`) or a single-chapter book by name (`Obadiah`).
- Translation: add its API.Bible id to `TRANSLATIONS` in `lib/bible.js`.

## Known limits
- Passage text is never cached by the service worker; `/api/passage` sends a 1-hour CDN cache header. Check the NIV/NLT license terms before relying on that.
- The One Year plan is © Tyndale House Publishers, used by permission; the chronological schedule is © Back to the Bible (Joni and Friends). The M'Cheyne calendar (1842) is in the layout by David F. Haslam (www.mcheyne.info). Permission to use any of these in a public app has not been checked, so this app is for personal use.
- The copyright notice shown in the footer is the one API.Bible returns with each passage.

## Verse of the day

Edit `verses/daily-verses.json` to change the list. Each entry is a reference such as `"Romans 5:1"` or `"Romans 5:1-2"`. One verse is shown per date, and the list repeats. Run `npm test` after editing to catch typos.
