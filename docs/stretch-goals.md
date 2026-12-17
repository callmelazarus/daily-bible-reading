# Stretch Goals

Things the owner wants to add and work on after the core app. These are ideas, not designs: each one needs a short design discussion before it is built.

## 1. More reading plans
Add plans beyond The One Year® Bible Reading Plan.

- Plans are already data: add a JSON file in `plans/` and register it in `src/plans.js`. The plan dropdown in the header already has disabled placeholders.
- Needs: the plan data itself (a source that allows its use), a way to pick the active plan and remember it per device, and tab labels that come from the plan instead of the fixed OT/NT/Psalm/Proverbs set.
- Plans that aren't one-entry-per-calendar-date (for example "Day 1 to Day 90") need a start date and a day counter, which the app doesn't have yet.
- Check each plan's copyright and permissions, as with the One Year Bible (© Tyndale House Publishers).
- Open questions: which plans, and where the data comes from.

## 2. Daily verse display
Show a "verse of the day" in the app.

- Open questions: where it appears (top of the page, or separate from the readings), and how verses are chosen: a hand-picked list, a verse from that day's reading, or a verse tied to the memorization feature.
- It would use the same `/api/passage` function and translation selector, so a verse list is a new data file of references. Each verse shown adds an API.Bible call, so it should be factored into the monthly quota.

## 3. Bible verse memorization
Help the reader memorize verses.

- Open questions: how the reader picks verses (from a list, or any verse they choose), and what practice looks like: reveal word by word, fill in the blanks, or type it from memory.
- Spaced repetition (reviewing each verse at growing intervals) is the usual approach and would need progress saved per device, since the app has no accounts.
- Any verse the reader chooses would break the current rule that the function only accepts references from the plan files. That rule exists to protect the 5,000 calls a month, so this needs a different safeguard.
- Caching verse text locally for practice depends on the NIV and NLT terms, which haven't been checked.

## Order
No order decided. Suggested: more plans first (the format is ready for it), then daily verse, then memorization, which is the largest.
