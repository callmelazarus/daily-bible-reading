# Daily Bible Reading

Shows the four daily readings of The One Year® Bible Reading Plan in the ESV, with day navigation.
Static Vite page + one Vercel function (`/api/passage`) that holds the ESV API key.

## Setup
1. Get an ESV API key at https://api.esv.org/ (free for non-commercial use).
2. Local: put `ESV_API_KEY=...` in `.env.local`, then `npx vercel dev`.
3. Deploy: in Vercel, Project → Settings → Environment Variables, add `ESV_API_KEY`; then `npx vercel` (preview) and `npx vercel --prod`.
4. On a phone, open the URL and choose "Add to Home Screen".

## Commands
`npm test` · `npm run build` · `npm run dev` (UI only; `/api` needs `vercel dev`)

## Adding a plan
Add a JSON file in `plans/` (same shape as `one-year-bible.json`) and register it in `src/plans.js`.

## Known limits
- Passage text is never cached by the service worker (ESV storage terms); `/api/passage` sends a 1-hour CDN cache header only.
- The plan is © Tyndale House Publishers, used by permission; this app is for personal use.
- **Passage length check not yet run.** `ESV_API_KEY=... node scripts/check-passage-lengths.js` (about 12 minutes, 730 requests) verifies no Old/New Testament passage is truncated by the ESV API. Run it once after getting your key and note the result here.
