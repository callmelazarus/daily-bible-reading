# Daily Bible Reading

Shows the daily readings of a Bible reading plan, in the NIV (default) or NLT, with day navigation. Three plans: The One Year® Bible Reading Plan, the Chronological Bible-in-a-Year plan and the M'Cheyne Bible Reading Plan.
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

## Caching: how API calls are saved
Every API.Bible request counts against the monthly limit, so responses from `/api/passage` are cached on Vercel's CDN (Content Delivery Network: servers around the world that keep copies close to visitors).

```
browser  →  Vercel CDN (nearby region)  →  /api/passage function  →  API.Bible
                  ↑ the cache is here
```

The whole configuration is one response header, set in `api/passage.js`. Nothing is switched on in the Vercel dashboard.

```
Cache-Control: public, s-maxage=86400, stale-while-revalidate=600
```

- `public`: shared caches may store the response.
- `s-maxage`: how long, in seconds, the CDN may reuse it: 86400 (24 hours) for a verse of the day, 3600 (1 hour) for a reading. It does not apply to browsers.
- `stale-while-revalidate=600`: for 10 minutes after that, the CDN serves the old copy while it fetches a new one in the background.

Each URL is cached separately, so each reference and translation has its own copy. The `x-vercel-cache` response header (browser developer tools, Network tab) shows what happened:

| Value | Meaning | API.Bible call? |
|---|---|---|
| `MISS` | No copy, so the function ran | Yes |
| `HIT` | The CDN sent its copy | No |
| `STALE` | The CDN sent an expired copy and is refreshing it | Yes, in the background |

What this means for the limit:
- A verse of the day costs about one call per day per translation in each region, however many visitors there are. The CDN may drop a copy early, so this is an estimate.
- Readings are cached for only an hour, so they are protected less. A longer time would save more calls; check the NIV/NLT caching terms first.
- A new deployment generally starts with an empty cache.
- Running locally there is no CDN, so requests use API calls.

Other ways calls are saved: nothing is requested until **Show verses** is tapped, loaded readings are kept in memory while open, and the landing page remembers the verse until a reload. The service worker caches the app's own files, never Bible text.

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
- The CDN caching of passage text (see Caching) has not been checked against the NIV/NLT license terms.
- The One Year plan is © Tyndale House Publishers, used by permission; the chronological schedule is © Back to the Bible (Joni and Friends). The M'Cheyne calendar (1842) is in the layout by David F. Haslam (www.mcheyne.info). Permission to use any of these in a public app has not been checked, so this app is for personal use.
- The copyright notice shown in the footer is the one API.Bible returns with each passage.

## Verse of the day

Edit `verses/daily-verses.json` to change the list. Each entry is a reference such as `"Romans 5:1"` or `"Romans 5:1-2"`. One verse is shown per date, and the list repeats. Run `npm test` after editing to catch typos.
