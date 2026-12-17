# Daily Bible Reading

Shows the four daily readings of The One Year® Bible Reading Plan, in the NIV (default) or NLT, with day navigation.
Static Vite page + one Vercel function (`/api/passage`) that holds the API.Bible key.

Deployed site: https://daily-bible-reading-5solas.vercel.app/

## Bible text: API.Bible
All passage text comes from [API.Bible](https://scripture.api.bible/), which provides the NIV and NLT used here.

**Why not the ESV?** The ESV API was the first choice, but it didn't work out for this project: it didn't allow use by an app built with AI. API.Bible does not carry the ESV, so the app uses the NIV and NLT instead.

## Setup
1. Get an API key at https://scripture.api.bible/ (the account must have the NIV and NLT).
2. Local: put `API_BIBLE_KEY=...` in `.env.local` (git-ignored), then `npm run dev` (serves the page and `/api/passage`).
3. Deploy: in Vercel, Project → Settings → Environment Variables, add `API_BIBLE_KEY`; then `npx vercel` (preview) and `npx vercel --prod`.
4. On a phone, open the URL and choose "Add to Home Screen".

## Commands
`npm test` · `npm run build` · `npm run dev` · `node --env-file=.env.local scripts/list-bibles.js` (lists the Bibles your key can use)

## Adding a plan or translation
- Plan: add a JSON file in `plans/` (same shape as `one-year-bible.json`) and register it in `src/plans.js`.
- Translation: add its API.Bible id to `TRANSLATIONS` in `lib/bible.js`.

## Known limits
- Passage text is never cached by the service worker; `/api/passage` sends a 1-hour CDN cache header. Check the NIV/NLT license terms before relying on that.
- The plan is © Tyndale House Publishers, used by permission; this app is for personal use.
- The copyright notice shown in the footer is the one API.Bible returns with each passage.
